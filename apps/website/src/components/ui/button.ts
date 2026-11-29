export interface UiButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'text' | 'dashed'
  intent?: 'normal' | 'danger' | 'warning' | 'success'
  size?: 'mini' | 'small' | 'medium' | 'large'
  shape?: 'square' | 'round' | 'circle'
  long?: boolean
  loading?: boolean
  disabled?: boolean
  htmlType?: 'button' | 'submit' | 'reset'
}
