import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-3xl font-bold">Medical Prescription Reader</h1>
      <p className="mt-2 text-gray-700">
        Capture a live photo of a prescription to extract text and get medicine suggestions.
      </p>
      <div className="mt-6">
        <Link href="/capture" className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
          Open Camera
        </Link>
      </div>
    </main>
  )
}


