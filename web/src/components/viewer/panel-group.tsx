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
  /** Opens a panel unless the person has already opened or closed one. */
  openIfUntouched: (id: string) => void;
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
  // Also false once a panel opened by itself, such as a linked finding.
  const followDefault = useRef(true);
  useEffect(() => {
    if (followDefault.current && isWide()) setOpenState(defaultOpen ?? null);
  }, [defaultOpen]);
  const setOpen = useCallback((next: SetStateAction<string | null>) => {
    touched.current = true;
    followDefault.current = false;
    setOpenState(next);
  }, []);
  const openIfUntouched = useCallback((id: string) => {
    if (touched.current) return;
    followDefault.current = false;
    setOpenState(id);
  }, []);
  const group = useMemo(
    () => ({ open, setOpen, openIfUntouched }),
    [open, setOpen, openIfUntouched],
  );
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
export function usePanelOpen(
  id: string,
): [boolean, (open: boolean) => void, () => void] {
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
  const openIfUntouched = group?.openIfUntouched;
  // For opens the person did not ask for, such as a linked finding loading.
  const openAutomatically = useCallback(() => {
    if (openIfUntouched) openIfUntouched(id);
    else setOwn(true);
  }, [id, openIfUntouched]);
  return [group ? group.open === id : own, setOpen, openAutomatically];
}
