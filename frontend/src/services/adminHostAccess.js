import { axiosClient } from "./axiosClient";

export async function fetchHostAccessRequests(status) {
  const { data } = await axiosClient.get("/admin/host-access-requests", {
    params: status && status !== "all" ? { status } : undefined,
  });
  return data?.items ?? [];
}

export async function fetchHostAccessRequestDetail(id) {
  const { data } = await axiosClient.get(`/admin/host-access-requests/${id}`);
  return data;
}

export async function approveHostAccessRequest(id, note) {
  const { data } = await axiosClient.post(`/admin/host-access-requests/${id}/approve`, { note });
  return data;
}

export async function rejectHostAccessRequest(id, note) {
  const { data } = await axiosClient.post(`/admin/host-access-requests/${id}/reject`, { note });
  return data;
}