import { assign, createMachine, fromCallback, raise } from 'xstate'
import type { StateNodeConfig } from 'xstate'
import type { WeilaCore } from 'main/core'
import {
  WL_LoginParam,
  WL_PromiseCallback,
  WL_PttAudioItem,
  WL_PttPackType,
} from 'main/internal-data'
import type { WL_AudioMsgData } from 'db/db-data'
import { WLPlayerType } from 'audio/audio-data'

interface MainFsmContext {
  loginParam: WL_LoginParam | null
  core: WeilaCore | null
}

export type MainFsmUserEvent =
  | { type: 'FSM_LOAD_RESOURCE_EVT'; data: WL_PromiseCallback<boolean> }
  | { type: 'FSM_LOGIN_SERVER_EVT'; data: WL_LoginParam }
  | { type: 'FSM_LOGOUT_EVT' }
  | { type: 'FSM_NET_CONNECTED_IND_EVT' }
  | { type: 'FSM_NET_CONNECTING_IND_EVT' }
  | { type: 'FSM_NET_DISCONNECT_IND_EVT' }
  | { type: 'FSM_NET_EXCEPTION_IND_EVT' }
  | { type: 'FSM_SYSTEM_WATCH_TIMEOUT_EVT' }
  | { type: 'FSM_LOGIN_PROCEDURE_FAIL_EVT'; data?: unknown }
  | { type: 'FSM_LOGIN_PROCEDURE_SUCC_EVT'; data?: unknown }

type MainFsmActorEvent =
  | { type: `xstate.done.actor.${string}`; output?: unknown }
  | { type: `xstate.error.actor.${string}`; error?: unknown }

type MainFsmEvent = MainFsmUserEvent | MainFsmActorEvent

const WATCHDOG_TICK_MS = 2000

const systemWatchdogActor = fromCallback<MainFsmUserEvent>(({ sendBack }) => {
  const timer = setInterval(() => {
    sendBack({ type: 'FSM_SYSTEM_WATCH_TIMEOUT_EVT' })
  }, WATCHDOG_TICK_MS)

  return () => clearInterval(timer)
})

interface MainFsmSnapshot {
  value: unknown
  matches: (state: string) => boolean
}

type MainActor = {
  getSnapshot(): MainFsmSnapshot
  subscribe(observer: (state: MainFsmSnapshot) => void): void
  send(event: MainFsmUserEvent): void
  start(): void
}

interface LoginProcedureFsm {
  readonly loginProcedure: StateNodeConfig<
    MainFsmContext,
    MainFsmEvent,
    any,
    any,
    any,
    any,
    any,
    any,
    any,
    any,
    any
  >
}

const loginProcedureFsm: LoginProcedureFsm = {
  loginProcedure: {
    initial: 'connecting',
    on: {
      FSM_LOGIN_PROCEDURE_SUCC_EVT: {
        target: 'dataInit',
      },

      FSM_LOGIN_PROCEDURE_FAIL_EVT: [
        {
          guard: 'isDefinitiveRejection',
          actions: 'onLoginRetryFail',
          target: 'inited',
          description: '服务器明确拒绝的失败不再重试',
        },
        {
          target: 'loginTry',
        },
      ],
    },

    states: {
      connecting: {
        entry: 'connectServer',
        description: '一旦进入此状态，首先执行连接网络',
        after: {
          '10000': {
            actions: raise({ type: 'FSM_LOGIN_PROCEDURE_FAIL_EVT' }),
          },
        },
        on: {
          FSM_NET_CONNECTED_IND_EVT: {
            target: 'logining',
          },
          FSM_NET_CONNECTING_IND_EVT: {
            actions: 'onConnecting',
          },
          FSM_NET_EXCEPTION_IND_EVT: {
            actions: raise({ type: 'FSM_LOGIN_PROCEDURE_FAIL_EVT' }),
          },
          FSM_NET_DISCONNECT_IND_EVT: {
            actions: raise({ type: 'FSM_LOGIN_PROCEDURE_FAIL_EVT' }),
          },
        },
      },
      logining: {
        on: {
          FSM_SYSTEM_WATCH_TIMEOUT_EVT: {
            actions: ['onSysTimeChecking'],
          },
        },
        invoke: [
          {
            src: 'systemWatchdog',
            id: 'system_watchdog',
          },
          {
            src: 'loginServer',
            id: 'login_server',
            input: ({ context, event }: { context: MainFsmContext; event: MainFsmEvent }) => ({
              context,
              event,
            }),
            onDone: [
              {
                actions: 'onLoginServerSucc',
              },
            ],
            onError: [
              {
                actions: 'onLoginServerFail',
              },
            ],
          },
        ],
        description: '调用登录接口开始登录\n',
      },
    },
  },
}

const initialMainFsmContext: MainFsmContext = {
  loginParam: null,
  core: null,
}

interface MainFsmTypes {
  context: MainFsmContext
  input: MainFsmContext
  events: MainFsmEvent
}

const mainFsmTypes: MainFsmTypes = Object.create(null)

const mainFsm = createMachine({
  types: mainFsmTypes,
  id: 'main',
  initial: 'uninit',
  context: ({ input }) => input ?? initialMainFsmContext,
  on: {
    FSM_LOGOUT_EVT: {
      target: '.logoutProcedure',
      actions: assign({ loginParam: () => null }),
    },
  },
  states: {
    uninit: {
      description: '此时系统未初始化，一些资源没有加载，例如wasm等。\n',
      on: {
        FSM_LOAD_RESOURCE_EVT: {
          description:
            '此事件由init调用触发，传入promise作为事件的数据，后续成功与否可以通过此通知调用者\n',
          target: 'loadingResource',
        },
      },
    },
    loadingResource: {
      invoke: {
        src: 'loadResource',
        id: 'loading_resource',
        input: ({ context, event }) => ({ context, event }),
        onError: [
          {
            actions: 'onResourceLoadFail',
            description: '加载数据失败，此时需要',
            target: 'exception',
          },
        ],
        onDone: [
          {
            actions: 'onLoadingResource',
            description: '数据加载成功，跳转到Inited状态。',
            target: 'inited',
          },
        ],
      },
      description:
        '这是加载资源的状态，加载wasm等资源。只有加载成功，后续才可以继续，否则失败后跳到异常状态',
    },
    exception: {
      entry: 'onException',
      type: 'final',
      description: '异常状态，此时最好发出异常提示\n',
    },
    inited: {
      description: '初始化完成状态。此时应该清空发送消息队列和等待队列\n',
      entry: 'onCoreInited',
      on: {
        FSM_LOGIN_SERVER_EVT: {
          target: 'loginProcedure',
          actions: assign({
            loginParam: ({ event }) => event.data,
          }),
        },
      },
    },
    ...loginProcedureFsm,
    dataInit: {
      entry: 'onDataInit',
      invoke: [
        {
          src: 'systemWatchdog',
          id: 'system_watchdog',
        },
        {
          src: 'prepareData',
          id: 'prepare_data',
          input: ({ context, event }) => ({ context, event }),
          onDone: {
            actions: 'onDataInited',
            target: 'ready',
          },
          onError: {
            actions: 'onDataPrepareFail',
            target: 'inited',
          },
        },
      ],
      on: {
        FSM_SYSTEM_WATCH_TIMEOUT_EVT: {
          actions: ['onSysTimeChecking'],
        },
        FSM_NET_DISCONNECT_IND_EVT: {
          target: 'loginProcedure',
        },
      },
    },
    loginTry: {
      description:
        '登录尝试状态，会自动启动每2秒重新返回登录流程。如果尝试次数超了或失败因为特殊原因，则不应该尝试了\n',
      on: {
        FSM_LOGIN_PROCEDURE_FAIL_EVT: {
          actions: 'onLoginRetryFail',
          target: 'inited',
        },
      },
      after: {
        '2000': [
          {
            guard: 'canRetry',
            target: 'loginProcedure',
          },
          {
            actions: 'onLoginRetryFail',
            target: 'inited',
          },
        ],
      },
    },
    ready: {
      entry: 'onReadyEntry',
      exit: 'onReadyExit',
      invoke: {
        src: 'systemWatchdog',
        id: 'system_watchdog',
      },
      description: '准备状态，此时可以做很多事情。\n每隔2秒，检查一下等待消息列表是否超时。',
      on: {
        FSM_SYSTEM_WATCH_TIMEOUT_EVT: {
          actions: ['onSysTimeChecking'],
        },

        FSM_NET_DISCONNECT_IND_EVT: {
          actions: 'onDisconnectInReadyState',
          target: 'loginProcedure',
        },
      },
    },
    logoutProcedure: {
      invoke: {
        src: 'logout',
        input: ({ context, event }) => ({ context, event }),
        onDone: [
          {
            target: 'inited',
          },
        ],
        onError: [
          {
            target: 'inited',
          },
        ],
      },
    },
  },
})

export type PttFsmUserEvent =
  | { type: 'FSM_PLAY_REALTIME_EVT'; data: WL_PttAudioItem }
  | { type: 'FSM_PLAY_HISTORY_EVT'; data: WL_PttAudioItem[] }
  | { type: 'FSM_PLAY_SINGLE_EVT'; data: WL_PttAudioItem }
  | { type: 'FSM_PLAY_NEXT_PTT_ITEM_EVT'; data?: WL_PttAudioItem }
  | {
      type: 'FSM_REQ_TALK_EVT'
      data: { callback: WL_PromiseCallback<boolean>; stopByErr: boolean }
    }
  | { type: 'FSM_REL_TALK_EVT'; data?: { stopByErr: boolean } }
  | { type: 'FSM_PTT_CODED_DATA_EVT'; data: Uint8Array }
  | { type: 'FSM_FEED_PTT_PAYLOAD_EVT'; data: WL_PttAudioItem }
  | { type: 'FSM_PTT_OUT_OF_PAYLOAD_EVT' }
  | { type: 'FSM_PTT_ITEM_PLAY_END_EVT' }
  | { type: 'FSM_PTT_CHECK_RESOURCE_EVT' }
  | { type: 'FSM_STOP_AND_PLAY_NEXT_EVT' }
  | { type: 'FSM_PAUSE_PLAY_EVT' }
  | { type: 'FSM_RESUME_PLAY_EVT' }
  | { type: 'FSM_STOP_EVT'; data?: unknown }
  | { type: 'FSM_PLAY_END_EVT'; data?: unknown }
  | { type: 'FSM_END_BACK_TO_IDLE_EVT' }

type PttFsmActorEvent = MainFsmActorEvent

export type PttFsmEvent = PttFsmUserEvent | PttFsmActorEvent

export interface PttTalkBurst {
  callback: WL_PromiseCallback<boolean>
  stopByErr: boolean
  curMarker: WL_PttPackType | null
  seqOfPackage: number
  frameBuffer: Uint8Array[] | null
}

export interface PttFsmContext {
  activePlayerType: WLPlayerType | null
  pendingStopEvent: PttFsmUserEvent | null
  talk: PttTalkBurst | null
  playingAudioList: string[]
  playingAudioMap: Map<string, WL_PttAudioItem>
  waitingAudioMap: Map<string, WL_PttAudioItem>
  recentCompletedAudioMap: Map<string, WL_AudioMsgData>
  streamPttPlayItem: WL_PttAudioItem | null
  singlePttPlayItem: WL_PttAudioItem | null
  historyPttPlayItems: WL_PttAudioItem[] | null
  historyPttPlayIndex: number
}

export type StartPlaybackFamily = 'realtime' | 'single' | 'history'

export interface StartPlaybackInput {
  family: StartPlaybackFamily
  playerType: WLPlayerType
}

interface PttFsmTypes {
  context: PttFsmContext
  events: PttFsmEvent
}

const pttFsmTypes: PttFsmTypes = Object.create(null)

const STOP_REPLAY_EVENTS = new Set<string>([
  'FSM_PLAY_SINGLE_EVT',
  'FSM_PLAY_HISTORY_EVT',
  'FSM_REQ_TALK_EVT',
])

const stoppingState: StateNodeConfig<
  PttFsmContext,
  PttFsmEvent,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any
> = {
  entry: [
    assign({
      pendingStopEvent: ({ event }: { event: PttFsmEvent }): PttFsmEvent => {
        return STOP_REPLAY_EVENTS.has(event.type) ? event : { type: 'FSM_END_BACK_TO_IDLE_EVT' }
      },
    }),
    'stopPlay',
  ],
  invoke: {
    src: 'finishStop',
    id: 'finish_stop',
    input: ({ context }: { context: PttFsmContext }) => ({
      playerType: context.activePlayerType,
    }),
    onDone: {
      actions: raise(
        ({ context }: { context: PttFsmContext }) =>
          context.pendingStopEvent ?? { type: 'FSM_END_BACK_TO_IDLE_EVT' },
      ),
    },
    onError: {
      actions: raise({ type: 'FSM_END_BACK_TO_IDLE_EVT' }),
      description: '停止流程异常时仍回到空闲，避免状态悬挂',
    },
  },
}

const pttFsm = createMachine({
  types: pttFsmTypes,
  id: 'PTTMachine',
  initial: 'idle',
  context: () => ({
    activePlayerType: null,
    pendingStopEvent: null,
    talk: null,
    playingAudioList: [],
    playingAudioMap: new Map(),
    waitingAudioMap: new Map(),
    recentCompletedAudioMap: new Map(),
    streamPttPlayItem: null,
    singlePttPlayItem: null,
    historyPttPlayItems: null,
    historyPttPlayIndex: 0,
  }),
  states: {
    idle: {
      entry: 'onIdle',
      on: {
        FSM_PLAY_REALTIME_EVT: 'realtimePlaying',
        FSM_PLAY_HISTORY_EVT: 'historyPlaying',
        FSM_PLAY_SINGLE_EVT: 'singlePlaying',
        FSM_REQ_TALK_EVT: {
          target: 'startTalk',
          actions: assign({
            talk: ({ event }: { event: PttFsmEvent }): PttTalkBurst | null => {
              if (event.type !== 'FSM_REQ_TALK_EVT' || !event.data) return null

              return {
                callback: event.data.callback,
                stopByErr: event.data.stopByErr,
                curMarker: null,
                seqOfPackage: 0,
                frameBuffer: null,
              }
            },
          }),
        },
      },
    },
    realtimePlaying: {
      entry: [
        assign({ activePlayerType: () => WLPlayerType.WL_PTT_STREAM_PLAYER }),
        'onEnterRealtime',
      ],
      exit: 'onExitRealtime',
      initial: 'playing',
      invoke: {
        src: 'startPlayback',
        id: 'start_playback',
        input: ({ event }: { event: PttFsmEvent }): StartPlaybackInput => ({
          family: 'realtime',
          playerType:
            event.type === 'FSM_PLAY_REALTIME_EVT' && event.data
              ? event.data.playerType
              : WLPlayerType.WL_PTT_STREAM_PLAYER,
        }),
        onError: {
          actions: raise(({ event }: { event: { type: string; error?: unknown } }) => ({
            type: 'FSM_STOP_EVT',
            data: event.error,
          })),
          description: '启动播放失败，停止本次播放',
        },
      },
      states: {
        playing: {
          entry: 'onPttPayloadPlaying',
          on: {
            FSM_PTT_OUT_OF_PAYLOAD_EVT: {
              target: 'waitPayload',
            },
            FSM_PTT_ITEM_PLAY_END_EVT: {
              actions: 'onPlayItemFinish',
            },
            FSM_PTT_CHECK_RESOURCE_EVT: 'checkPttSource',
            FSM_FEED_PTT_PAYLOAD_EVT: {
              actions: 'feedData',
            },
            FSM_STOP_AND_PLAY_NEXT_EVT: {
              actions: 'stopAndPlayNext',
            },
          },
        },
        checkPttSource: {
          invoke: {
            src: 'checkPttPlayingList',
            id: 'check_ptt_source',
            onError: {
              actions: raise({ type: 'FSM_PLAY_END_EVT' }),
              description: '没有数据了，此时可以结束播音',
            },
            onDone: {
              actions: raise(
                ({ event }: { event: { type: string; output?: WL_PttAudioItem } }) => ({
                  type: 'FSM_PLAY_NEXT_PTT_ITEM_EVT',
                  data: event.output,
                }),
              ),
              description: '还有数据，播放下一条',
            },
          },
          on: {
            FSM_PLAY_NEXT_PTT_ITEM_EVT: {
              actions: 'onPlayNextItem',
              target: 'playing',
            },
          },
        },
        waitPayload: {
          entry: 'onPttPayloadWaiting',
          on: {
            FSM_FEED_PTT_PAYLOAD_EVT: 'playing',
          },
        },
      },
      on: {
        FSM_PLAY_HISTORY_EVT: 'realtimeStop',
        FSM_PLAY_SINGLE_EVT: 'realtimeStop',
        FSM_REQ_TALK_EVT: 'realtimeStop',
        FSM_STOP_EVT: {
          target: 'realtimeStop',
          actions: 'onStopPttPlay',
        },
        FSM_PLAY_END_EVT: 'realtimeStop',
      },
    },
    realtimeStop: {
      ...stoppingState,
      on: {
        FSM_PLAY_HISTORY_EVT: 'historyPlaying',
        FSM_PLAY_SINGLE_EVT: 'singlePlaying',
        FSM_REQ_TALK_EVT: 'startTalk',
        FSM_END_BACK_TO_IDLE_EVT: 'idle',
      },
    },
    historyPlaying: {
      entry: [
        assign({ activePlayerType: () => WLPlayerType.WL_PTT_HISTORY_PLAYER }),
        'onHistoryPlaying',
      ],
      initial: 'playing',
      invoke: {
        src: 'startPlayback',
        id: 'start_playback',
        input: (): StartPlaybackInput => ({
          family: 'history',
          playerType: WLPlayerType.WL_PTT_HISTORY_PLAYER,
        }),
        onError: {
          actions: raise(({ event }: { event: { type: string; error?: unknown } }) => ({
            type: 'FSM_PLAY_END_EVT',
            data: event.error,
          })),
          description: '启动播放失败，结束本次播放',
        },
      },
      states: {
        playing: {
          entry: 'onPttPayloadPlaying',
          on: {
            FSM_PTT_ITEM_PLAY_END_EVT: {
              actions: 'onPlayHistoryItemFinish',
            },
            FSM_PTT_CHECK_RESOURCE_EVT: 'checkPttSource',
            FSM_FEED_PTT_PAYLOAD_EVT: {
              actions: 'feedData',
            },
            FSM_STOP_AND_PLAY_NEXT_EVT: {
              actions: 'stopAndPlayNext',
            },
          },
        },
        checkPttSource: {
          invoke: {
            src: 'checkHistoryList',
            id: 'check_history_source',
            onError: {
              actions: raise({ type: 'FSM_PLAY_END_EVT' }),
              description: '没有数据了，此时可以结束播音',
            },
            onDone: {
              actions: raise(
                ({ event }: { event: { type: string; output?: WL_PttAudioItem } }) => ({
                  type: 'FSM_PLAY_NEXT_PTT_ITEM_EVT',
                  data: event.output,
                }),
              ),
              description: '还有数据，播放下一条',
            },
          },
          on: {
            FSM_PLAY_NEXT_PTT_ITEM_EVT: {
              actions: 'onPlayNextItem',
              target: 'playing',
            },
          },
        },
      },
      on: {
        FSM_PLAY_END_EVT: 'historyStopping',
        FSM_STOP_EVT: 'historyStopping',
        FSM_PLAY_SINGLE_EVT: 'historyStopping',
        FSM_REQ_TALK_EVT: 'historyStopping',
      },
    },
    historyStopping: {
      ...stoppingState,
      on: {
        FSM_REQ_TALK_EVT: 'startTalk',
        FSM_PLAY_SINGLE_EVT: 'singlePlaying',
        FSM_END_BACK_TO_IDLE_EVT: 'idle',
      },
    },
    startTalk: {
      invoke: {
        src: 'startTalking',
        id: 'request_talk',
        input: ({ event }) => event,
        onDone: {
          actions: 'onRequestTalkResult',
          target: 'talking',
        },
        onError: {
          actions: 'onRequestTalkResult',
          target: 'talkStop',
        },
      },
      on: {
        FSM_REL_TALK_EVT: {
          actions: 'onReleaseTalk',
          target: 'talkStop',
        },
        FSM_REQ_TALK_EVT: {
          actions: 'rejectTalkRequest',
        },
      },
    },
    talking: {
      entry: 'onTalking',
      invoke: {
        src: 'recorderFrames',
        id: 'recorder_frames',
      },
      on: {
        FSM_REL_TALK_EVT: {
          actions: 'onReleaseTalk',
          target: 'talkStop',
        },
        FSM_PTT_CODED_DATA_EVT: [
          {
            guard: 'burstPacketFull',
            actions: ['appendBurstFrame', 'emitBurstPacket'],
          },
          {
            actions: 'appendBurstFrame',
          },
        ],
      },
    },
    talkStop: {
      invoke: {
        src: 'stopTalk',
        id: 'release_talk',
        input: ({ context }: { context: PttFsmContext }) => context.talk,
        onDone: 'idle',
        onError: 'idle',
      },
      on: {
        FSM_REQ_TALK_EVT: {
          actions: 'rejectTalkRequest',
        },
      },
    },
    singlePlaying: {
      entry: [
        assign({ activePlayerType: () => WLPlayerType.WL_PTT_SINGLE_PLAYER }),
        'onSinglePlayEntry',
      ],
      exit: 'onSinglePlayExit',
      invoke: {
        src: 'startPlayback',
        id: 'start_playback',
        input: (): StartPlaybackInput => ({
          family: 'single',
          playerType: WLPlayerType.WL_PTT_SINGLE_PLAYER,
        }),
        onError: {
          actions: raise(({ event }: { event: { type: string; error?: unknown } }) => ({
            type: 'FSM_STOP_EVT',
            data: event.error,
          })),
          description: '启动播放失败，停止本次播放',
        },
      },
      on: {
        FSM_STOP_EVT: 'singleStopping',
        FSM_REQ_TALK_EVT: 'singleStopping',
        FSM_PTT_ITEM_PLAY_END_EVT: {
          actions: 'onSinglePlayFinish',
        },
        FSM_PLAY_END_EVT: 'singleStopping',
        FSM_PLAY_SINGLE_EVT: 'singleStopping',
        FSM_PLAY_HISTORY_EVT: 'singleStopping',
        FSM_FEED_PTT_PAYLOAD_EVT: {
          actions: 'feedData',
        },
        FSM_PAUSE_PLAY_EVT: {
          actions: 'onPausePlay',
        },
        FSM_RESUME_PLAY_EVT: {
          actions: 'onResumePlay',
        },
      },
    },
    singleStopping: {
      ...stoppingState,
      on: {
        FSM_PLAY_SINGLE_EVT: 'singlePlaying',
        FSM_REQ_TALK_EVT: 'startTalk',
        FSM_PLAY_HISTORY_EVT: 'historyPlaying',
        FSM_END_BACK_TO_IDLE_EVT: 'idle',
      },
    },
  },
})

const fsmEvents = {
  FSM_LOAD_RESOURCE_EVT: 'FSM_LOAD_RESOURCE_EVT',
  FSM_LOGIN_SERVER_EVT: 'FSM_LOGIN_SERVER_EVT',
  FSM_NET_DISCONNECT_IND_EVT: 'FSM_NET_DISCONNECT_IND_EVT',
  FSM_NET_CONNECTED_IND_EVT: 'FSM_NET_CONNECTED_IND_EVT',
  FSM_NET_CONNECTING_IND_EVT: 'FSM_NET_CONNECTING_IND_EVT',
  FSM_NET_EXCEPTION_IND_EVT: 'FSM_NET_EXCEPTION_IND_EVT',
  FSM_LOGIN_PROCEDURE_FAIL_EVT: 'FSM_LOGIN_PROCEDURE_FAIL_EVT',
  FSM_LOGIN_PROCEDURE_SUCC_EVT: 'FSM_LOGIN_PROCEDURE_SUCC_EVT',
  FSM_SYSTEM_WATCH_TIMEOUT_EVT: 'FSM_SYSTEM_WATCH_TIMEOUT_EVT',
  FSM_LOGOUT_EVT: 'FSM_LOGOUT_EVT',

  FSM_END_BACK_TO_IDLE_EVT: 'FSM_END_BACK_TO_IDLE_EVT',
  FSM_PLAY_REALTIME_EVT: 'FSM_PLAY_REALTIME_EVT',
  FSM_PLAY_HISTORY_EVT: 'FSM_PLAY_HISTORY_EVT',
  FSM_PLAY_SINGLE_EVT: 'FSM_PLAY_SINGLE_EVT',
  FSM_REQ_TALK_EVT: 'FSM_REQ_TALK_EVT',

  FSM_FEED_PTT_PAYLOAD_EVT: 'FSM_FEED_PTT_PAYLOAD_EVT',
  FSM_PTT_OUT_OF_PAYLOAD_EVT: 'FSM_PTT_OUT_OF_PAYLOAD_EVT',
  FSM_PTT_ITEM_PLAY_END_EVT: 'FSM_PTT_ITEM_PLAY_END_EVT',
  FSM_PTT_CHECK_RESOURCE_EVT: 'FSM_PTT_CHECK_RESOURCE_EVT',
  FSM_PLAY_NEXT_PTT_ITEM_EVT: 'FSM_PLAY_NEXT_PTT_ITEM_EVT',
  FSM_STOP_AND_PLAY_NEXT_EVT: 'FSM_STOP_AND_PLAY_NEXT_EVT',

  FSM_PLAY_END_EVT: 'FSM_PLAY_END_EVT',
  FSM_STOP_EVT: 'FSM_STOP_EVT',
  FSM_PAUSE_PLAY_EVT: 'FSM_PAUSE_PLAY_EVT',
  FSM_RESUME_PLAY_EVT: 'FSM_RESUME_PLAY_EVT',
  FSM_REL_TALK_EVT: 'FSM_REL_TALK_EVT',
  FSM_PTT_CODED_DATA_EVT: 'FSM_PTT_CODED_DATA_EVT',
} as const

export { mainFsm, pttFsm, fsmEvents, systemWatchdogActor, type MainActor, type MainFsmContext }
