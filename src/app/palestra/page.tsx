import { Suspense } from "react";
import { PalestraView } from "../../components/palestra-view";
import { Loading } from "../../components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PalestraView />
    </Suspense>
  );
}
