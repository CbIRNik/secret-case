import { Elysia } from "elysia";
import { z } from "zod";
import {
  addSellerProductImage,
  addWbCatalogProduct,
  approveModerationChangeRequest,
  createSellerCatalogProduct,
  createSellerChangeRequestRecord,
  listModerationCatalogProducts,
  listModerationChangeRequests,
  listPublicCatalogProducts,
  listSellerProducts,
  rejectModerationChangeRequest,
  searchCatalogProducts,
  searchWbCatalogProducts,
  syncWbCatalogProducts,
  toggleCatalogProductBlocked,
  updateSellerCatalogProduct,
  type ProductSyncLog,
} from "~~/backend/lib/catalog/service";
import { idSchema, plainTextSchema } from "~~/backend/lib/validation";
import type {
  ProductChangeRequestDto,
  ProductChangeRequestModerationDto,
  ProductDto,
} from "~~/core/contracts/api";
import { requestMutationOptions, runRequestHandler } from "../lib/request-event";

const catalogProductCreateBodySchema = z.object({
  title: plainTextSchema,
  priceMinor: z.coerce.number().int().positive(),
  currency: z.literal("RUB").optional(),
  imageUrls: z.array(z.string().trim().url().max(2_000)).max(50).optional(),
});

const catalogProductParamsSchema = z.object({
  id: idSchema,
});

const catalogProductUpdateBodySchema = z
  .object({
    title: plainTextSchema.optional(),
    priceMinor: z.coerce.number().int().positive().optional(),
    imageUrls: z.array(z.string().trim().url().max(2_000)).max(50).optional(),
  })
  .refine(
    (value) =>
      value.title !== undefined
      || value.priceMinor !== undefined
      || value.imageUrls !== undefined,
    "At least one field must be provided",
  );

const catalogChangeRequestBodySchema = z
  .object({
    productId: idSchema,
    title: plainTextSchema.optional(),
    priceMinor: z.coerce.number().int().positive().optional(),
  })
  .refine(
    (value) => value.title !== undefined || value.priceMinor !== undefined,
    "At least one field must be provided",
  );

const catalogChangeRequestParamsSchema = z.object({
  id: idSchema,
});

const catalogRejectChangeRequestBodySchema = z.object({
  reason: z.string().trim().min(1).max(500).optional(),
});

const catalogSearchQuerySchema = z.object({
  q: z.string().trim().optional(),
});

const wbSearchQuerySchema = z.object({
  q: z.string().trim().min(2).max(255),
});

const wbAddBodySchema = z.object({
  wbProductId: z.string().trim().min(1).max(128),
});

const sellerProductImageBodySchema = z.object({
  objectKey: z.string().trim().min(1).max(512),
  url: z.string().trim().url().max(2_000),
  width: z.coerce.number().int().positive().max(10_000).nullable().optional(),
  height: z.coerce.number().int().positive().max(10_000).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).max(100_000).optional(),
});

type ProductListResponse = { items: ProductDto[] };
type ProductItemResponse = { item: ProductDto };
type ProductChangeRequestResponse = { item: ProductChangeRequestDto };
type ProductChangeRequestListResponse = { items: ProductChangeRequestModerationDto[] };
type ProductApproveChangeRequestResponse = {
  request: ProductChangeRequestDto;
  product: ProductDto;
};
type ProductRejectChangeRequestResponse = { request: ProductChangeRequestDto };
type SellerProductImageResponse = {
  image: {
    id: string;
    productId: string;
    objectKey: string;
    url: string;
    width: number | null;
    height: number | null;
    sortOrder: number;
    createdAt: string;
  };
};
type WbSyncResponse = {
  summary: { updated: number; skipped: number };
  logs: ProductSyncLog[];
};

export function catalogRoutes() {
  return new Elysia({ name: "catalog-routes" })
    .get(
      "/v1/catalog/products",
      (context) =>
        runRequestHandler<ProductListResponse>(context, async (event) =>
          listPublicCatalogProducts(event),
        ),
    )
    .post(
      "/v1/catalog/products",
      (context) =>
        runRequestHandler<ProductItemResponse>(
          context,
          async (event) => {
          const body = catalogProductCreateBodySchema.parse(context.body ?? {});
            return createSellerCatalogProduct(event, body);
          },
          requestMutationOptions(context),
        ),
      { body: catalogProductCreateBodySchema },
    )
    .patch(
      "/v1/catalog/products/:id",
      (context) =>
        runRequestHandler<ProductItemResponse>(
          context,
          async (event) => {
          const params = catalogProductParamsSchema.parse(context.params ?? {});
          const body = catalogProductUpdateBodySchema.parse(context.body ?? {});
            return updateSellerCatalogProduct(event, {
            id: params.id,
            title: body.title,
            priceMinor: body.priceMinor,
              imageUrls: body.imageUrls,
            });
          },
          requestMutationOptions(context, context.params),
        ),
      {
        params: catalogProductParamsSchema,
        body: catalogProductUpdateBodySchema,
      },
    )
    .post(
      "/v1/catalog/products/:id/block",
      (context) =>
        runRequestHandler<ProductItemResponse>(
          context,
          async (event) => {
            const params = catalogProductParamsSchema.parse(context.params ?? {});
            return toggleCatalogProductBlocked(event, params.id, true);
          },
          requestMutationOptions(context, context.params),
        ),
      { params: catalogProductParamsSchema },
    )
    .post(
      "/v1/catalog/products/:id/unblock",
      (context) =>
        runRequestHandler<ProductItemResponse>(
          context,
          async (event) => {
            const params = catalogProductParamsSchema.parse(context.params ?? {});
            return toggleCatalogProductBlocked(event, params.id, false);
          },
          requestMutationOptions(context, context.params),
        ),
      { params: catalogProductParamsSchema },
    )
    .get(
      "/v1/catalog/moderation/products",
      (context) =>
        runRequestHandler<ProductListResponse>(context, async (event) =>
          listModerationCatalogProducts(event),
        ),
    )
    .post(
      "/v1/catalog/change-requests",
      (context) =>
        runRequestHandler<ProductChangeRequestResponse>(
          context,
          async (event) => {
            const body = catalogChangeRequestBodySchema.parse(context.body ?? {});
            return createSellerChangeRequestRecord(event, body);
          },
          requestMutationOptions(context),
        ),
      { body: catalogChangeRequestBodySchema },
    )
    .get(
      "/v1/catalog/moderation/change-requests",
      (context) =>
        runRequestHandler<ProductChangeRequestListResponse>(context, async (event) =>
          listModerationChangeRequests(event),
        ),
    )
    .post(
      "/v1/catalog/moderation/change-requests/:id/approve",
      (context) =>
        runRequestHandler<ProductApproveChangeRequestResponse>(
          context,
          async (event) => {
            const params = catalogChangeRequestParamsSchema.parse(context.params ?? {});
            return approveModerationChangeRequest(event, params.id);
          },
          requestMutationOptions(context, context.params),
        ),
      { params: catalogChangeRequestParamsSchema },
    )
    .post(
      "/v1/catalog/moderation/change-requests/:id/reject",
      (context) =>
        runRequestHandler<ProductRejectChangeRequestResponse>(
          context,
          async (event) => {
            const params = catalogChangeRequestParamsSchema.parse(context.params ?? {});
            const body = catalogRejectChangeRequestBodySchema.parse(context.body ?? {});
            return rejectModerationChangeRequest(event, params.id, body);
          },
          requestMutationOptions(context, context.params),
        ),
      {
        params: catalogChangeRequestParamsSchema,
        body: catalogRejectChangeRequestBodySchema,
      },
    )
    .get(
      "/v1/catalog/search",
      (context) =>
        runRequestHandler<ProductListResponse>(context, async (event) => {
          const query = catalogSearchQuerySchema.parse(context.query ?? {});
          return searchCatalogProducts(event, query.q ?? "");
        }),
      { query: catalogSearchQuerySchema },
    )
    .get(
      "/v1/catalog/seller/products",
      (context) =>
        runRequestHandler<ProductListResponse>(context, async (event) =>
          listSellerProducts(event),
        ),
    )
    .post(
      "/v1/catalog/seller/products/:id/images",
      (context) =>
        runRequestHandler<SellerProductImageResponse>(
          context,
          async (event) => {
            const params = catalogProductParamsSchema.parse(context.params ?? {});
            const body = sellerProductImageBodySchema.parse(context.body ?? {});
            return addSellerProductImage(event, params.id, body);
          },
          requestMutationOptions(context, context.params),
        ),
      {
        params: catalogProductParamsSchema,
        body: sellerProductImageBodySchema,
      },
    )
    .get(
      "/v1/catalog/wb/search",
      (context) =>
        runRequestHandler<ProductListResponse>(context, async (event) => {
          const query = wbSearchQuerySchema.parse(context.query ?? {});
          return searchWbCatalogProducts(event, query.q);
        }),
      { query: wbSearchQuerySchema },
    )
    .post(
      "/v1/catalog/wb/add",
      (context) =>
        runRequestHandler<ProductItemResponse>(
          context,
          async (event) => {
            const body = wbAddBodySchema.parse(context.body ?? {});
            return addWbCatalogProduct(event, body.wbProductId);
          },
          requestMutationOptions(context),
        ),
      { body: wbAddBodySchema },
    )
    .post(
      "/v1/catalog/wb/sync",
      (context) =>
        runRequestHandler<WbSyncResponse>(
          context,
          async (event) => syncWbCatalogProducts(event),
          requestMutationOptions(context),
        ),
    );
}
