import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

type MetaPixel = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push?: MetaPixel;
  loaded?: boolean;
  version?: string;
};

type PixelWindow = Window & {
  fbq?: MetaPixel;
  _fbq?: MetaPixel;
  __SCAC_META_PIXEL_INITIALIZED?: boolean;
  __SCAC_META_PIXEL_OWNER?: boolean;
};

function initializeSalesPixel() {
  const pixelWindow = window as PixelWindow;

  // This flag is visible to the same-origin sales iframe before it is mounted.
  pixelWindow.__SCAC_META_PIXEL_OWNER = true;

  if (!pixelWindow.fbq) {
    const fbq = ((...args: unknown[]) => {
      if (fbq.callMethod) {
        fbq.callMethod.apply(fbq, args);
      } else {
        fbq.queue.push(args);
      }
    }) as MetaPixel;

    if (!pixelWindow._fbq) pixelWindow._fbq = fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    pixelWindow.fbq = fbq;

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    const firstScript = document.getElementsByTagName("script")[0];
    if (firstScript?.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.head.appendChild(script);
    }
  }

  const tracker = pixelWindow.fbq;
  if (tracker && !pixelWindow.__SCAC_META_PIXEL_INITIALIZED) {
    tracker("init", "1721500886195229");
    tracker("track", "PageView");
    tracker("track", "ViewContent", {
      content_name: "Sing Confidently at Church",
      content_type: "product",
      value: 14.90,
      currency: "USD",
    });
    pixelWindow.__SCAC_META_PIXEL_INITIALIZED = true;
  }
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Offer Unavailable — Daily Skill Lab" },
      {
        name: "description",
        content:
          "This offer is no longer available. Existing customers can access their purchased app using their purchase email.",
      },
      { property: "og:title", content: "Offer Unavailable — Daily Skill Lab" },
      {
        property: "og:description",
        content:
          "This offer is no longer available. Existing customers can access their purchased app using their purchase email.",
      },
    ],
  }),
  component: function ClosedOfferPage() {
    const [pixelReady, setPixelReady] = useState(false);

    useEffect(() => {
      initializeSalesPixel();
      setPixelReady(true);
    }, []);

    // Keep the existing parent/iframe Pixel ownership guard intact.
    if (!pixelReady) return null;

    return (
      <iframe
        src={`/sales.html${window.location.search}`}
        title="Offer unavailable"
        style={{ border: 0, width: "100%", height: "100dvh", display: "block" }}
      />
    );
  },
});
