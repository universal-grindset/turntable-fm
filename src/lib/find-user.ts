// A room can still reference a user who has left.
export function findUser<TUser>(users: Record<string, TUser>, id: string): TUser | undefined {
  return users[id];
}
