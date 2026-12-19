import { useMutation } from '@tanstack/react-query';
import {
  signIn,
  signOut,
  requestReset,
  updatePassword,
} from '../supabase/auth';

export const useSignIn = () => useMutation({ mutationFn: signIn });
export const useSignOut = () => useMutation({ mutationFn: signOut });
export const useRequestReset = () => useMutation({ mutationFn: requestReset });
export const useUpdatePassword = () =>
  useMutation({ mutationFn: updatePassword });
