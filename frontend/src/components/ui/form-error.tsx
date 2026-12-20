type FormErrorProps = {
  message?: string | null;
  success?: string | null;
};

export function FormError({ message, success }: FormErrorProps) {
  if (!message && !success) return null;

  return (
    <p
      role={message ? "alert" : "status"}
      className={`rounded-lg px-3.5 py-3 text-sm ${
        message ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
      }`}
    >
      {message ?? success}
    </p>
  );
}
