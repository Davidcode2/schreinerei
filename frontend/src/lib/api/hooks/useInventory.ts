import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "../client"
import type {
  AdjustStockRequest,
  CreateMaterialRequest,
  CreateOrderRequestDto,
  Category,
  Material,
  EnrichedStockHistoryEntry,
  MaterialStockHistoryEntry,
  OrderRequest,
  OrderStatusQuery,
  SiteMaterialHistoryEntry,
  UpdateMaterialRequest,
} from "@/types/inventory"
import type {
  ApproveOrderRequestDto,
  CreateCategoryRequest,
  StockInRequest,
  UpdateCategoryRequest,
  WithdrawRequest,
  MarkOrderedRequestDto,
  FulfillOrderRequestDto,
} from "@/types/generated"

// === Categories ===

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => apiClient.get<Category[]>("/api/v1/inventory/categories"),
    staleTime: 30000,
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateCategoryRequest) =>
      apiClient.post<Category>("/api/v1/inventory/categories", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] })
    },
  })
}

export function useUpdateCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCategoryRequest }) =>
      apiClient.patch<Category>(`/api/v1/inventory/categories/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] })
    },
  })
}

export function useDeleteCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/v1/inventory/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] })
    },
  })
}

// === Materials ===

export function useMaterials(categoryId?: string) {
  return useQuery({
    queryKey: ["materials", categoryId],
    queryFn: () => {
      const params = categoryId ? `?category_id=${categoryId}` : ""
      return apiClient.get<Material[]>(`/api/v1/inventory/materials${params}`)
    },
    staleTime: 30000,
  })
}

export function useMaterial(id: string) {
  return useQuery({
    queryKey: ["material", id],
    queryFn: () => apiClient.get<Material>(`/api/v1/inventory/materials/${id}`),
    enabled: !!id,
    staleTime: 30000,
  })
}

export function useMaterialHistory(id: string) {
  return useQuery({
    queryKey: ["material-history", id],
    queryFn: () =>
      apiClient.get<MaterialStockHistoryEntry[]>(
        `/api/v1/inventory/materials/${id}/history`
      ),
    enabled: !!id,
    staleTime: 30000,
  })
}

export function useEnrichedMaterialHistory(id: string) {
  return useQuery({
    queryKey: ["material-history-enriched", id],
    queryFn: () =>
      apiClient.get<EnrichedStockHistoryEntry[]>(
        `/api/v1/inventory/materials/${id}/history/enriched`
      ),
    enabled: !!id,
    staleTime: 30000,
  })
}

export function useSiteMaterialHistory(siteId: string, limit = 50) {
  return useQuery({
    queryKey: ["site-material-history", siteId, limit],
    queryFn: () =>
      apiClient.get<SiteMaterialHistoryEntry[]>(
        `/api/v1/inventory/sites/${siteId}/history`
      ),
    enabled: !!siteId,
    staleTime: 30000,
  })
}

export function useCreateMaterial() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateMaterialRequest) =>
      apiClient.post<Material>("/api/v1/inventory/materials", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materials"] })
    },
  })
}

export function useUpdateMaterial() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateMaterialRequest }) =>
      apiClient.patch<Material>(`/api/v1/inventory/materials/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materials"] })
      queryClient.invalidateQueries({ queryKey: ["material"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
      queryClient.invalidateQueries({ queryKey: ["site-summary"] })
    },
  })
}

export function useAdjustMaterialStock() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: AdjustStockRequest & { id: string }) =>
      apiClient.post<Material>(`/api/v1/inventory/materials/${id}/adjust`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materials"] })
      queryClient.invalidateQueries({ queryKey: ["material"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
    },
  })
}

export function useStockInMaterial() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, ...data }: StockInRequest & { id: string }) =>
      apiClient.post<Material>(`/api/v1/inventory/materials/${id}/stock-in`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materials"] })
      queryClient.invalidateQueries({ queryKey: ["material"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
    },
  })
}

export function useWithdrawMaterial() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: WithdrawRequest & { id: string }) =>
      apiClient.post<Material>(`/api/v1/inventory/materials/${id}/withdraw`, {
        quantity: data.quantity,
        notes: data.notes,
        site_id: data.site_id ?? null,
        disposal: data.disposal ?? false,
        last_package_taken: data.last_package_taken ?? false,
      }),
    onSuccess: (material, { id, site_id }) => {
      queryClient.setQueryData<Material>(["material", id], material)
      queryClient.setQueriesData<Material[]>({ queryKey: ["materials"] }, (items) =>
        items?.map((item) => item.id === id ? { ...item, ...material } : item)
      )
      queryClient.invalidateQueries({ queryKey: ["materials"] })
      queryClient.invalidateQueries({ queryKey: ["material", id] })
      queryClient.invalidateQueries({ queryKey: ["material-history", id] })
      queryClient.invalidateQueries({ queryKey: ["material-history-enriched", id] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
      queryClient.invalidateQueries({ queryKey: ["inventory-alerts"] })
      if (site_id) {
        queryClient.invalidateQueries({ queryKey: ["site-material-history", site_id] })
        queryClient.invalidateQueries({ queryKey: ["site-summary", site_id] })
        queryClient.invalidateQueries({ queryKey: ["site-invoice-summary", site_id] })
      }
    },
  })
}

// === Low Stock ===

export function useLowStockMaterials() {
  return useQuery({
    queryKey: ["low-stock"],
    queryFn: () => apiClient.get<Material[]>("/api/v1/inventory/low-stock"),
    staleTime: 30000,
  })
}

export function useInventoryAlerts() {
  return useQuery({
    queryKey: ["inventory-alerts"],
    queryFn: () => apiClient.get<Material[]>("/api/v1/inventory/alerts"),
    staleTime: 30000,
  })
}

// === QR Lookup ===

export function useQrLookup(code: string | null) {
  return useQuery({
    queryKey: ["qr-lookup", code],
    queryFn: () => apiClient.get<Material>(`/api/v1/inventory/qr/${code}`),
    enabled: !!code,
    staleTime: 30000,
  })
}

// === Order Requests ===

export function useOrderRequests(query?: OrderStatusQuery, enabled: boolean = true) {
  return useQuery({
    queryKey: ["order-requests", query],
    queryFn: () => {
      const params = query?.status ? `?status=${query.status}` : ""
      return apiClient.get<OrderRequest[]>(`/api/v1/inventory/orders${params}`)
    },
    enabled,
    staleTime: 30000,
  })
}

export function useCreateOrderRequest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateOrderRequestDto) =>
      apiClient.post<OrderRequest>("/api/v1/inventory/orders", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["order-requests"] })
      queryClient.invalidateQueries({ queryKey: ["material"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
    },
  })
}

export function useApproveOrderRequest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ApproveOrderRequestDto }) =>
      apiClient.post<OrderRequest>(`/api/v1/inventory/orders/${id}/approve`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["order-requests"] })
      queryClient.invalidateQueries({ queryKey: ["material"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
    },
  })
}

export function useMarkOrderRequestOrdered() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: MarkOrderedRequestDto }) =>
      apiClient.post<OrderRequest>(`/api/v1/inventory/orders/${id}/ordered`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["order-requests"] })
      queryClient.invalidateQueries({ queryKey: ["material"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
    },
  })
}

export function useCancelOrderRequest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ApproveOrderRequestDto }) =>
      apiClient.post<OrderRequest>(`/api/v1/inventory/orders/${id}/cancel`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["order-requests"] })
      queryClient.invalidateQueries({ queryKey: ["material"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
    },
  })
}

export function useFulfillOrderRequest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: FulfillOrderRequestDto }) =>
      apiClient.post<OrderRequest>(`/api/v1/inventory/orders/${id}/fulfill`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["order-requests"] })
      queryClient.invalidateQueries({ queryKey: ["material"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
    },
  })
}

export function useDeleteMaterial() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete(`/api/v1/inventory/materials/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["materials"] })
      queryClient.invalidateQueries({ queryKey: ["low-stock"] })
    },
  })
}
