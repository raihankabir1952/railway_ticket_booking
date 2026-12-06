
export interface Station {
  _id: string;
  name: string;
  code: string;
  division: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStationInput {
  name: string;
  code: string;
  division: string;
}

export interface UpdateStationInput {
  name: string;
  code: string;
  division: string;
}


export interface Station {
  _id: string;
  name: string;
  code: string;
  division: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrainSearchStation {
  name: string;
  code?: string;
}

export interface CreateStationInput {
  name: string;
  code: string;
  division: string;
}

export interface UpdateStationInput {
  name: string;
  code: string;
  division: string;
}
