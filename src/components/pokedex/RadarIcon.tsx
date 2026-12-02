type Props = {
  /** Fills the stat shape (an active toggle). */
  filled?: boolean;
  className?: string;
};

/** A six-axis radar chart; takes the colour of the text around it. */
export function RadarIcon({ filled = false, className = "size-4" }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" />
      <path
        d="M12 7l4.5 2.5L17 15l-5 3-4-3.5V9.5z"
        fill={filled ? "currentColor" : "none"}
      />
    </svg>
  );
}
