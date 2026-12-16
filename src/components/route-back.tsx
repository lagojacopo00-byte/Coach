"use client";

import { usePathname, useRouter } from "next/navigation";
import { BackArrow } from "./ui";

const ROOTS = ["/", "/settimane", "/corsa", "/palestra", "/profilo"];

/** Sulle pagine aperte da un'altra (simulatore, mobilità, elenco corse, cose da fare) mette la freccia indietro. */
export function RouteBack() {
  const path = usePathname();
  const router = useRouter();
  if (ROOTS.includes(path)) return null;
  const parent = path.startsWith("/corsa") || path.startsWith("/mobilita") ? "/corsa" : path.startsWith("/todo") ? "/profilo" : "/";
  return (
    <>
      <BackArrow onClick={() => (window.history.length > 1 ? router.back() : router.push(parent))} />
      <div className="h-10" aria-hidden />
    </>
  );
}
