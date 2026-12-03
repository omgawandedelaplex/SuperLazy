function Button({ title, type = "button", disabled = false, className = "" }) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`h-10 min-w-20 rounded-xl bg-blue-700 px-4 py-1.5 text-center text-white ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      } ${className}`}
    >
      {title}
    </button>
  );
}

export default Button;
