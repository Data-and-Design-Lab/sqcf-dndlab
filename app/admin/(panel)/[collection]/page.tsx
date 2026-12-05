import { notFound } from "next/navigation";
import { getCollection } from "@/lib/collections";
import { CollectionView } from "../../_components/CollectionView";

export default function CollectionPage({ params }: { params: { collection: string } }) {
  if (!getCollection(params.collection)) notFound();
  return <CollectionView key={params.collection} collectionKey={params.collection} />;
}
