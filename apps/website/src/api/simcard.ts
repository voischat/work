export type SimcardType = 0 | 1 | 2

export interface SimCardDto {
  imsi?: string
  iccid: string
  expiry_date: string
  recharge?: boolean
  product: string
  imei: string
  user_num: string
  user_nick: string
}

export interface SimcardPageDto {
  count: number
  simcards: SimCardDto[]
}

export interface RenewOrderDto {
  amount: number
  status: number
  charge_status: number
  order_no: string
  order_desc: string
  iccid: string
  created: string
}

export interface RenewOrderPageDto {
  count: number
  orders: RenewOrderDto[]
}

export interface CreatedRenewOrderDto {
  amount: number
  currency: string
  order_no: string
  product_desc: string
  product_id: string
  product_name: string
}

export interface NativeOrderDto {
  order_no: string
  trade_no: string
  code_url: string
}
