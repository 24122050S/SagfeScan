import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #059669 0%, #047857 100%)",
          borderRadius: "112px",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <svg
          width="340"
          height="340"
          viewBox="0 0 256 256"
          fill="none"
        >
          <path
            d="M128 24L216 62V128C216 184 178 225 128 242C78 225 40 184 40 128V62L128 24Z"
            fill="#ECFDF5"
          />
          <path
            d="M92 132L118 158L168 106"
            stroke="#059669"
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
