"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { Letter } from "@/lib/vault/types";
import { SPRING } from "@/lib/utils";

/** A letter is read on paper, in both themes, and in the one typeface of the app that is made for reading. */
export function LetterPaper({ letter, onClose }: { letter: Letter | null; onClose: () => void }) {
  return (
    <Dialog.Root open={letter !== null} onOpenChange={(open) => !open && onClose()}>
      <AnimatePresence>
        {letter ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount><motion.div className="fixed inset-0 z-50 bg-black/75" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} /></Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.div initial={{ opacity: 0, y: 40, rotateX: -14 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ ...SPRING, damping: 32 }} style={{ transformPerspective: 1200, transformOrigin: "50% 0%" }} className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[86dvh] max-w-[620px] -translate-y-1/2 overflow-y-auto overscroll-contain rounded-[6px] bg-[#fbf6ea] px-7 py-9 text-[#2a2314] shadow-float outline-none sm:px-14 sm:py-14">
                <Dialog.Close aria-label="Close the letter" className="absolute top-3 right-3 grid size-10 place-items-center rounded-full text-[#6d6047] hover:bg-black/5"><X className="size-5" /></Dialog.Close>
                <Dialog.Title className="pr-6 font-letter text-[25px] leading-tight font-medium tracking-[-0.01em] sm:text-[30px]">{letter.title}</Dialog.Title>
                <p className="mt-7 font-letter text-[18.5px] leading-[1.65] whitespace-pre-wrap sm:text-[20px]">{letter.body}</p>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}
