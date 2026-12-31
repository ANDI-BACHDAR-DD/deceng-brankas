"use client";

import { ImageUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";

type Reader = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null;
const loadReader = async (): Promise<Reader> => (await import("jsqr")).default;

/** Reads a QR code from the camera or from a photo. The pictures stay in the memory of this page. */
export function Scanner({ open, onOpenChange, onFound }: { open: boolean; onOpenChange: (open: boolean) => void; onFound: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [say, setSay] = useState("Hold the QR code of a certificate in front of the camera.");
  const found = useRef(onFound);
  useEffect(() => {
    found.current = onFound;
  }, [onFound]);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let current = true;
    setSay("Hold the QR code of a certificate in front of the camera.");
    void (async () => {
      try {
        const [read, camera] = await Promise.all([loadReader(), navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } } })]);
        stream = camera;
        const view = video.current;
        if (!current || !view) return camera.getTracks().forEach((track) => track.stop());
        view.srcObject = camera;
        await view.play();
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true })!;
        const look = () => {
          if (!current) return;
          if (view.videoWidth > 0) {
            canvas.width = view.videoWidth;
            canvas.height = view.videoHeight;
            context.drawImage(view, 0, 0);
            const code = read(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
            if (code) return found.current(code.data);
          }
          timer = window.setTimeout(look, 180);
        };
        look();
      } catch {
        if (current) setSay("The camera isn't available here. Choose a photo of the code instead, or type it.");
      }
    })();
    return () => {
      current = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [open]);

  async function fromPhoto(file: File | undefined) {
    if (!file) return;
    try {
      const [read, picture] = await Promise.all([loadReader(), createImageBitmap(file)]);
      const scale = Math.min(1, 1600 / Math.max(picture.width, picture.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(picture.width * scale);
      canvas.height = Math.round(picture.height * scale);
      const context = canvas.getContext("2d")!;
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const code = read(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      if (code) onFound(code.data);
      else setSay("No code was found in this photo. Try one that is sharper and closer.");
    } catch {
      setSay("This file can't be opened as a photo.");
    }
  }
  return (
    <Panel open={open} onOpenChange={onOpenChange} title="Scan a share">
      <video ref={video} muted playsInline className="mt-1 aspect-square w-full rounded-2xl bg-black object-cover" />
      <p role="status" className="mt-4 text-[15px] leading-relaxed text-muted">{say}</p>
      <Button asChild className="mt-4"><label className="cursor-pointer focus-within:outline-2 focus-within:outline-gold-ink"><ImageUp />Choose a photo<input type="file" accept="image/*" className="sr-only" onChange={(event) => void fromPhoto(event.target.files?.[0])} /></label></Button>
    </Panel>
  );
}
