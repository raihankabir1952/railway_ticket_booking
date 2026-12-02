export interface Station {
  id: string
  name: string
  code: string
  division: string
  isActive: boolean
}

export interface TrainSearchStation {
  name: string
  code?: string
}
