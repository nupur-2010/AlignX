import { getUser } from "../lib/api.js";
import { useQuery } from "@tanstack/react-query";

export const useGetUser = () => {
  const authUser = useQuery({
    queryKey: ["authUser"],
    queryFn: getUser,
    retry: false,
  });
  return {
    isLoading: authUser.isLoading,
    authUser: authUser.data?.data?.user,
  };
};
