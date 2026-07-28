import { useState } from "react"
import { Hash } from "lucide-react"

const sizeMap = {
  xs: "w-5 h-5 text-[8px]",
  sm: "w-8 h-8 text-[10px]",
  md: "w-10 h-10 text-sm",
  lg: "w-14 h-14 text-lg",
  xl: "w-20 h-20 text-2xl",
  "2xl": "w-24 h-24 text-3xl",
}

const ringMap = {
  xs: "",
  sm: "border-2 border-border",
  md: "border-2 border-border",
  lg: "border-2 border-border",
  xl: "border-4 border-bg",
  "2xl": "border-4 border-bg",
}

export const Avatar = ({
  src,
  name,
  type = "user",
  size = "xl",
  className = "",
  onClick,
  isOnline = false,
  showOnline = false,
}) => {
  const [imgError, setImgError] = useState(false)

  const showImage = src && !imgError

  const ring = ringMap[size]
  const dim = sizeMap[size]

  const initials = name?.charAt(0).toUpperCase() || "?"

  let fallback
  if (type === "group") {
    fallback = (
      <div
        className={`${dim} rounded-full bg-linear-to-br from-primary-600 to-primary-500 flex items-center justify-center text-white font-bold shrink-0 ${ring} ${className}`}
      >
        <Hash className="w-1/2 h-1/2 text-white/80" />
      </div>
    )
  } else {
    fallback = (
      <div
        className={`${dim} rounded-full bg-linear-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-bold shrink-0 ${ring} ${className}`}
      >
        {initials}
      </div>
    )
  }

  return (
    <div className={`relative shrink-0 ${className}`} onClick={onClick}>
      {showImage ? (
        <div
          className={`${dim} rounded-full overflow-hidden shrink-0 ${ring}`}
        >
          <img
            src={src}
            alt={name || "avatar"}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        </div>
      ) : (
        fallback
      )}
      {showOnline && isOnline && (
        <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-success-500 border-2 border-bg rounded-full shadow-lg shadow-success-500/30" />
      )}
    </div>
  )
}
