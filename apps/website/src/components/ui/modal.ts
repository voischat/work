export interface UiModalProps {
  modelValue?: boolean
  title?: string
  footer?: boolean
  width?: string | number
  maskClosable?: boolean
  escToClose?: boolean
  closable?: boolean
  bodyStyle?: string | Record<string, string>
}
