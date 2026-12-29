import { Suspense } from "react"
import { VehicleList } from "@/components/vehicle-list"

export default function ExplorePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
      <Suspense>
        <VehicleList />
      </Suspense>
    </div>
  )
}
