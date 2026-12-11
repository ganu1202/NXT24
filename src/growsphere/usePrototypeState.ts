"use client";

import { useEffect, useState } from "react";
import { CHANGE_EVENT, prototypeStore } from "./store";

export function usePrototypeState() {
  const [snapshot, setSnapshot] = useState(prototypeStore.get());
  useEffect(() => {
    const update = () => setSnapshot({ ...prototypeStore.get() });
    window.addEventListener(CHANGE_EVENT, update);
    return () => window.removeEventListener(CHANGE_EVENT, update);
  }, []);
  return snapshot;
}
