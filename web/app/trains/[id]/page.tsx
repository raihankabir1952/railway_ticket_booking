import PublicTrainDetails from "@/components/trains/PublicTrainDetails"

export default async function PublicTrainDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <PublicTrainDetails trainId={id} />
}
