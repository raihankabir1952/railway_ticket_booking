import TrainSearchResults from "@/components/trains/search/TrainSearchResults"

type SearchParams = Record<string, string | string[] | undefined>

function firstValue(value: string | string[] | undefined): string {
  if (typeof value === "string") return value.trim()
  if (Array.isArray(value)) return value[0]?.trim() ?? ""
  return ""
}

export default async function TrainSearchPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams

  return (
    <TrainSearchResults
      from={firstValue(params.from)}
      to={firstValue(params.to)}
      date={firstValue(params.date)}
    />
  )
}
