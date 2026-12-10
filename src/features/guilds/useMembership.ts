// Purpose: join/leave for one Guild. The single source of membership logic, used by Discover,
// the Guild overview and the 3D room panel alike.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { joinGuild, leaveGuild, listAllMemberships } from '@/api/client'
import { usePersonaId } from '@/session/sessionStore'

export function useMembership(guildId: string) {
  const employeeId = usePersonaId()
  const queryClient = useQueryClient()
  const memberships = useQuery({ queryKey: ['memberships'], queryFn: listAllMemberships })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['memberships'] })
  const join = useMutation({ mutationFn: () => joinGuild(employeeId, guildId), onSuccess: refresh })
  const leave = useMutation({ mutationFn: () => leaveGuild(employeeId, guildId), onSuccess: refresh })

  return {
    joined: Boolean(memberships.data?.some((m) => m.employeeId === employeeId && m.guildId === guildId)),
    isLoading: memberships.isLoading,
    pending: join.isPending || leave.isPending,
    error: join.error ?? leave.error,
    join: () => join.mutate(),
    leave: () => leave.mutate(),
  }
}
