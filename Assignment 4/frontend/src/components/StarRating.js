export default function StarRating({ value = 0, onChange, readOnly = false }) {
  return (
    <div className={`star-rating ${readOnly ? 'readonly' : ''}`} role={readOnly ? 'img' : 'radiogroup'} aria-label={`Rating: ${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        if (readOnly) {
          return (
            <span
              key={star}
              className={`star ${filled ? 'filled' : ''}`}
              aria-hidden="true"
            >
              ★
            </span>
          );
        }
        return (
          <button
            key={star}
            type="button"
            className={`star star-btn ${filled ? 'filled' : ''}`}
            onClick={() => onChange?.(star)}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
            aria-checked={value === star}
            role="radio"
          >
            ★
          </button>
        );
      })}
    </div>
  );
}
