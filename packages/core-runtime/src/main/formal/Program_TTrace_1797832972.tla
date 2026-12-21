---- MODULE Program_TTrace_1797832972 ----
EXTENDS Sequences, TLCExt, Program, Toolbox, Naturals, TLC

_expression ==
    LET Program_TEExpression == INSTANCE Program_TEExpression
    IN Program_TEExpression!expression
----

_trace ==
    LET Program_TETrace == INSTANCE Program_TETrace
    IN Program_TETrace!trace
----

_inv ==
    ~(
        TLCGet("level") = Len(_TETrace)
        /\
        model = ([phase |-> [type |-> "string", value |-> <<99, 111, 110, 110, 101, 99, 116, 105, 110, 103>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> TRUE], retryCount |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> TRUE]])
    )
----

_init ==
    /\ model = _TETrace[1].model
----

_next ==
    /\ \E i,j \in DOMAIN _TETrace:
        /\ \/ /\ j = i + 1
              /\ i = TLCGet("level")
        /\ model  = _TETrace[i].model
        /\ model' = _TETrace[j].model

\* Uncomment the ASSUME below to write the states of the error trace
\* to the given file in Json format. Note that you can pass any tuple
\* to `JsonSerialize`. For example, a sub-sequence of _TETrace.
    \* ASSUME
    \*     LET J == INSTANCE Json
    \*         IN J!JsonSerialize("Program_TTrace_1797832972.json", _TETrace)

=============================================================================

 Note that you can extract this module `Program_TEExpression`
  to a dedicated file to reuse `expression` (the module in the 
  dedicated `Program_TEExpression.tla` file takes precedence 
  over the module `Program_TEExpression` below).

---- MODULE Program_TEExpression ----
EXTENDS Sequences, TLCExt, Program, Toolbox, Naturals, TLC

expression == 
    [
        \* To hide variables of the `Program` spec from the error trace,
        \* remove the variables below.  The trace will be written in the order
        \* of the fields of this record.
        model |-> model
        
        \* Put additional constant-, state-, and action-level expressions here:
        \* ,_stateNumber |-> _TEPosition
        \* ,_modelUnchanged |-> model = model'
        
        \* Format the `model` variable as Json value.
        \* ,_modelJson |->
        \*     LET J == INSTANCE Json
        \*     IN J!ToJson(model)
        
        \* Lastly, you may build expressions over arbitrary sets of states by
        \* leveraging the _TETrace operator.  For example, this is how to
        \* count the number of times a spec variable changed up to the current
        \* state in the trace.
        \* ,_modelModCount |->
        \*     LET F[s \in DOMAIN _TETrace] ==
        \*         IF s = 1 THEN 0
        \*         ELSE IF _TETrace[s].model # _TETrace[s-1].model
        \*             THEN 1 + F[s-1] ELSE F[s-1]
        \*     IN F[_TEPosition - 1]
    ]

=============================================================================



Parsing and semantic processing can take forever if the trace below is long.
 In this case, it is advised to uncomment the module below to deserialize the
 trace from a generated binary file.

\*
\*---- MODULE Program_TETrace ----
\*EXTENDS IOUtils, Program, TLC
\*
\*trace == IODeserialize("Program_TTrace_1797832972.bin", TRUE)
\*
\*=============================================================================
\*

---- MODULE Program_TETrace ----
EXTENDS Program, TLC

trace == 
    <<
    ([model |-> [phase |-> [type |-> "string", value |-> <<105, 110, 105, 116, 101, 100>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> FALSE], retryCount |-> [type |-> "number", value |-> [i |-> 0, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 0, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> FALSE]]]),
    ([model |-> [phase |-> [type |-> "string", value |-> <<99, 111, 110, 110, 101, 99, 116, 105, 110, 103>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> TRUE], retryCount |-> [type |-> "number", value |-> [i |-> 0, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 0, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> FALSE]]]),
    ([model |-> [phase |-> [type |-> "string", value |-> <<108, 111, 103, 105, 110, 105, 110, 103>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> TRUE], retryCount |-> [type |-> "number", value |-> [i |-> 0, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 0, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> FALSE]]]),
    ([model |-> [phase |-> [type |-> "string", value |-> <<100, 97, 116, 97, 73, 110, 105, 116>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> TRUE], retryCount |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> TRUE]]]),
    ([model |-> [phase |-> [type |-> "string", value |-> <<99, 111, 110, 110, 101, 99, 116, 105, 110, 103>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> TRUE], retryCount |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> TRUE]]]),
    ([model |-> [phase |-> [type |-> "string", value |-> <<108, 111, 103, 105, 110, 105, 110, 103>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> TRUE], retryCount |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> TRUE]]]),
    ([model |-> [phase |-> [type |-> "string", value |-> <<100, 97, 116, 97, 73, 110, 105, 116>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> TRUE], retryCount |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> TRUE]]]),
    ([model |-> [phase |-> [type |-> "string", value |-> <<99, 111, 110, 110, 101, 99, 116, 105, 110, 103>>], retrySuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], callbackSuccessors |-> [type |-> "lobject", keys |-> <<<<48>>, <<49>>, <<50>>>>, vals |-> (<<48>> :> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], sessionSuccessors |-> [type |-> "lobject", keys |-> <<<<49>>, <<50>>, <<51>>>>, vals |-> (<<49>> :> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<50>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]] @@ <<51>> :> [type |-> "number", value |-> [i |-> 3, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]])], loginParamLive |-> [type |-> "boolean", value |-> TRUE], retryCount |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], callbackInvocations |-> [type |-> "number", value |-> [i |-> 1, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], session |-> [type |-> "number", value |-> [i |-> 2, e |-> 0, m |-> <<>>, k |-> "int", neg |-> FALSE]], appCallbackDead |-> [type |-> "boolean", value |-> TRUE]]])
    >>
----


=============================================================================

---- CONFIG Program_TTrace_1797832972 ----
CONSTANTS
    None = None
    Empty = Empty
    Absent = Absent
    CallCode <- ProgramCallCode
    LoopIteration <- ProgramLoopIteration
    CallBuiltin <- ModelCallBuiltin
    InstantiateCode <- ProgramInstantiateCode
    SourceUnits <- ProgramSourceUnits
    RunBody <- ProgramRunBody
    ResumeCode <- ProgramResumeCode
    HostTimeZone <- ProgramHostTimeZone
    HostFileLocation <- ProgramHostFileLocation
    HostFilePath <- ProgramHostFilePath
    HostModulePackageJson <- ProgramHostModulePackageJson
    HostReactFile <- ProgramHostReactFile
    HostProcess <- ProgramHostProcess
    HostBuiltinModule <- ProgramHostBuiltinModule
    HostNavigator <- ProgramHostNavigator
    HostEntryFrames <- ProgramHostEntryFrames
    HostDefaultStackTraceLimit <- ProgramHostDefaultStackTraceLimit
    HostDateFormat <- ProgramHostDateFormat
    HostLocale <- ProgramHostLocale
    HostRealmFact <- ProgramHostRealmFact
    HostParseDate <- ProgramHostParseDate
    HostCalendarYear <- ProgramHostCalendarYear
    HostCalendarMonthDay <- ProgramHostCalendarMonthDay
    HostIntl <- ProgramHostIntl
    HostLearn <- ProgramHostLearn
    HostDomOwners <- ProgramHostDomOwners
    IsEmptyFunctionCode <- ProgramIsEmptyFunctionCode
    IsRuntimeNamedClass <- ProgramIsRuntimeNamedClass
    ModuleNode <- ProgramModuleNode
    ModuleDeclarations <- ProgramModuleDeclarations
    ProxyCreate <- StubProxyCreate
    ProxyGetPrototypeOf <- StubProxyGetPrototypeOf
    ProxySetPrototypeOf <- StubProxySetPrototypeOf
    ProxyIsExtensible <- StubProxyIsExtensible
    ProxyPreventExtensions <- StubProxyPreventExtensions
    ProxyGetOwnProperty <- StubProxyGetOwnProperty
    ProxyDefineOwnProperty <- StubProxyDefineOwnProperty
    ProxyHasProperty <- StubProxyHasProperty
    ProxyGet <- StubProxyGet
    ProxySet <- StubProxySet
    ProxyDelete <- StubProxyDelete
    ProxyOwnPropertyKeys <- StubProxyOwnPropertyKeys
    ProxyCall <- StubProxyCall
    ProxyConstruct <- StubProxyConstruct
    GroupBy <- StubGroupBy
    SuppressedErrorConstructor <- StubSuppressedErrorConstructor
    AddDisposableResource <- StubAddDisposableResource
    EnvDisposables <- StubEnvDisposables
    DisposeFrom <- StubDisposeFrom
    OrdinaryWrappedFunctionCall <- StubOrdinaryWrappedFunctionCall
    RegExpCreate <- StubRegExpCreate
    ArrayBufferByteLength <- StubArrayBufferByteLength
    TypedArraySize <- StubTypedArraySize
    TypedArrayLength <- StubTypedArrayLength
    TypedArrayGetElement <- StubTypedArrayGetElement
    TypedArrayGetOwnProperty <- StubTypedArrayGetOwnProperty
    TypedArrayDefineOwnProperty <- StubTypedArrayDefineOwnProperty
    TypedArraySet <- StubTypedArraySet
    TypedArrayOwnPropertyKeys <- StubTypedArrayOwnPropertyKeys
    ValidateTypedArrayBounds <- StubValidateTypedArrayBounds
    AllocCell <- StubAllocCell
    Slots <- StubSlots
    SetSlots <- StubSetSlots
    ResolvePromiseWith <- StubResolvePromiseWith
    RejectPromise <- StubRejectPromise
    NewPromiseCapability <- StubNewPromiseCapability
    PromiseResolve <- StubPromiseResolve
    AddPromiseReactions <- StubAddPromiseReactions
    EvalScript <- StubEvalScript
    PerformEval <- StubPerformEval
    CreateDynamicFunction <- StubCreateDynamicFunction
    ModuleAt <- StubModuleAt
    NamespaceHasProperty <- StubNamespaceHasProperty
    NamespaceDelete <- StubNamespaceDelete
    NamespaceGet <- StubNamespaceGet
    NamespaceGetOwnProperty <- StubNamespaceGetOwnProperty
    NamespaceDefineOwnProperty <- StubNamespaceDefineOwnProperty
    NamespaceOwnPropertyKeys <- StubNamespaceOwnPropertyKeys
    StartImport <- StubStartImport
    IntlToLocaleString <- StubIntlToLocaleString
    IntlLocaleCompare <- StubIntlLocaleCompare
    IntlTransformCase <- StubIntlTransformCase
    TsNull = Null
    TsUndefined = Undefined
    Null = Null
    Undefined = Undefined

INVARIANT
    _inv

CHECK_DEADLOCK
    \* CHECK_DEADLOCK off because of PROPERTY or INVARIANT above.
    FALSE

INIT
    _init

NEXT
    _next

CONSTANT
    _TETrace <- _trace

ALIAS
    _expression
=============================================================================
\* Generated on Mon Dec 21 14:02:52 GMT+8 2026