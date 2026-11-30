// Both identity and restaurant membership are mandatory, regardless of date or UI flags.
export async function authorizeAdmin(
  request: Request,
  authenticate: (request: Request) => Promise<{ id?: string } | null>,
  isMember: (userId: string) => Promise<boolean>,
): Promise<boolean> {
  const user = await authenticate(request);
  if (!user?.id) return false;
  return isMember(user.id);
}
