"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { isWide } from "./screen";

type Group = {
  open: string | null;
  setOpen: Dispatch<SetStateAction<string | null>>;
};

const PanelGroupContext = createContext<Group | null>(null);

/**
 * Lets at most one of the panels inside it be open, so the panels never cover
 * the whole model. On phones they all start closed.
 */
export function PanelGroup({
  defaultOpen,
  children,
}: {
  defaultOpen?: string;
  children: ReactNode;
}) {
  const [open, setOpenState] = useState<string | null>(() =>
    isWide() ? (defaultOpen ?? null) : null,
  );
  // Lists such as clashes arrive after the panels, so until the person opens
  // or closes a panel, follow the default as it changes.
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current && isWide()) setOpenState(defaultOpen ?? null);
  }, [defaultOpen]);
  const setOpen = useCallback((next: SetStateAction<string | null>) => {
    touched.current = true;
    setOpenState(next);
  }, []);
  const group = useMemo(() => ({ open, setOpen }), [open, setOpen]);
  return (
    <PanelGroupContext.Provider value={group}>
      {children}
    </PanelGroupContext.Provider>
  );
}

/**
 * Whether the panel `id` is open, and a way to open or close it. Outside a
 * PanelGroup each panel keeps its own state, open on wide screens.
 */
export function usePanelOpen(id: string): [boolean, (open: boolean) => void] {
  const group = useContext(PanelGroupContext);
  const [own, setOwn] = useState(isWide);
  const setGroupOpen = group?.setOpen;
  // Stable, so panels can use it in effects without running them again.
  const setOpen = useCallback(
    (open: boolean) => {
      if (!setGroupOpen) return setOwn(open);
      setGroupOpen((current) => (open ? id : current === id ? null : current));
    },
    [id, setGroupOpen],
  );
  return [group ? group.open === id : own, setOpen];
}
