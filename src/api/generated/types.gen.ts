export type SaveVisitPreparationSnapshotRequest = {
    expectedVersion?: number;
    lines?: Array<VisitPreparationSnapshotLineRequest>;
    confirmPreparation?: boolean;
};

export type VisitPreparationSnapshotLineRequest = {
    productVariantId?: string;
    lineType?: string;
    requestedQuantity?: number;
    saleUnitPrice?: number;
    priceChangeReason?: string | null;
    note?: string | null;
    originalSalesTransactionDetailId?: string | null;
    returnReasonCode?: string | null;
    unlinkedReturnReason?: string | null;
    sourceOrderRequestId?: string | null;
};

export type AccountProductMappingResponse = {
    id?: string;
    accountId?: string;
    productId?: string;
    preferred?: boolean;
    priceFloor?: number | null;
    accountDefaultPrice?: number | null;
    note?: string | null;
    status?: string;
    updatedAt?: string;
    accountSalePriceEffectiveFrom?: string | null;
    displayOrder?: number;
    versionToken?: number;
};

export type SalesTransactionDetailResponse = {
    id?: string;
    productVariantId?: string;
    lineType?: string;
    quantity?: number;
    unitPriceSnapshot?: number;
    amount?: number;
    unitCostSnapshot?: number | null;
    costAmount?: number | null;
    dispatchUnitPriceSnapshot?: number;
    salesRepProfit?: number;
    originalSalesTransactionDetailId?: string | null;
    remainingReturnQuantity?: number | null;
};

export type SalesTransactionResponse = {
    id?: string;
    accountId?: string;
    salesRepUserId?: string;
    visitSessionId?: string | null;
    courierShipmentId?: string | null;
    originalTransactionId?: string | null;
    transactionType?: string;
    status?: string;
    transactionAt?: string;
    subtotalAmount?: number;
    discountAmount?: number;
    totalAmount?: number;
    postedAt?: string | null;
    idempotencyKey?: string | null;
    note?: string | null;
    salesChannel?: string;
    inventorySourceStockLocationId?: string | null;
    deliveryMemo?: string | null;
    details?: Array<SalesTransactionDetailResponse>;
};
