interface AvatarProps {
  name: string
  src: string
  size?: number
  className?: string
}

export function Avatar({ name, src, size = 36, className = '' }: AvatarProps) {
  return (
    <img
      src={src}
      alt={`${name}'s avatar`}
      width={size}
      height={size}
      className={`shrink-0 rounded-full bg-gray-200 object-cover ring-2 ring-white ${className}`}
      style={{ width: size, height: size }}
    />
  )
}
