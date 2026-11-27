import { axiosClient } from "./axiosClient";

export async function submitHostAccessRequest(payload) {
  const { data } = await axiosClient.post("/host/access-request", payload);
  return data;
}

export async function fetchHostAccessStatus() {
  const { data } = await axiosClient.get("/host/access-request/status");
  return data;
}