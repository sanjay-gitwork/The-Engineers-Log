import * as React from "react";
import { ImageResponse } from "next/og";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    React.createElement(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#09090b",
          borderRadius: "96px",
          border: "12px solid #27272a",
          color: "#60a5fa",
          fontFamily: "ui-monospace, monospace",
          fontSize: "240px",
          fontWeight: 700,
        },
      },
      ">_",
    ),
    {
      width: 512,
      height: 512,
    },
  );
}
