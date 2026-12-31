import { toast } from "sonner";

// Messages appear at the top here, because Save and Publish are at the bottom.
const place = { position: "top-center" } as const;

export const notify = {
  success: (message: string, description?: string) => toast.success(message, { ...place, description }),
  info: (message: string) => toast.info(message, place),
  error: (message: string, description?: string) => toast.error(message, { ...place, description, duration: 8000 }),
};
