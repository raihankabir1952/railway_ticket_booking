"use client"

import TrainForm from "@/components/operator/trains/TrainForm"
import { createTrain } from "@/lib/api/trains"

export default function AddTrainPage() {
  return <TrainForm mode="create" onSubmit={createTrain} />
}
