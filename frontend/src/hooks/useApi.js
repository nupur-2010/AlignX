import {
  register,
  verifyEmail,
  resendOtp,
  login,
  changeProfile,
  forgotPasswordRequest,
  resetPassword,
  logout,
} from "../lib/api.js";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { initSocket, destroySocket } from "./useSocket.js";

const useRegister = () => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: register,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["authUser"] }),
  });
  return { registerMutation: mutate, isPending, error };
};

const useVerifyEmail = () => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: verifyEmail,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["authUser"] }),
  });
  return {
    verifyEmailMutation: mutate,
    isPending1: isPending,
    error1: error,
  };
};

const useResendOtp = () => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: resendOtp,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["authUser"] }),
  });
  return { resendOtpMutation: mutate, isPending2: isPending, error2: error };
};

const useLogin = () => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: login,
    onSuccess: async (data) => {
      if (data?.data?.accessToken) {
        localStorage.setItem("token", data.data.accessToken);
      }
      await initSocket();
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
    },
  });
  return { loginMutation: mutate, isPending1: isPending, error1: error };
};

const useChangeProfile = () => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: changeProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["authUser"] }),
  });
  return {
    changeProfileMutation: mutate,
    isPending: isPending,
    error: error,
  };
};

const useForgotPasswordRequest = () => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: forgotPasswordRequest,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["authUser"] }),
  });
  return {
    forgotPasswordRequestMutation: mutate,
    isPending2: isPending,
    error2: error,
  };
};

const useResetPassword = () => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: resetPassword,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["authUser"] }),
  });
  return { resetPasswordMutation: mutate, isPending, error };
};

const useLogout = () => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      localStorage.removeItem("token");
      destroySocket();
      queryClient.invalidateQueries({ queryKey: ["authUser"] });
    },
  });
  return { logoutMutation: mutate, isPending, error };
};

export {
  useRegister,
  useVerifyEmail,
  useResendOtp,
  useLogin,
  useChangeProfile,
  useForgotPasswordRequest,
  useResetPassword,
  useLogout,
};
