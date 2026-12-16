import { useCallback } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import type { components } from '../../api/schema';
import { formatPrice } from '../../track/format';
import type { OrderView, PointView, RequestView } from '../orders/model';
import type { Values } from './template';

export type TemplateView = components['schemas']['TemplateView'];
export type TemplateKind = TemplateView['kind'];

export interface ContactData {
  templates: TemplateView[];
  points: PointView[];
}

let cache: Promise<ContactData> | undefined;

/** Templates and points change rarely: one load per page, again after the administrator saves a template. */
function loadContactData(): Promise<ContactData> {
  if (cache) return cache;
  const templates = unwrap(api.GET('/api/v1/admin/message-templates'));
  const points = unwrap(api.GET('/api/v1/admin/points'));
  const loading = Promise.all([templates, points]).then(([t, p]) => ({ templates: t, points: p }));
  loading.catch(() => {
    cache = undefined;
  });
  cache = loading;
  return loading;
}

export function forgetContactData(): void {
  cache = undefined;
}

export function useContactData(): ContactData | undefined {
  const load = useCallback(() => loadContactData(), []);
  return useQuery(load).data;
}

export function templateBody(data: ContactData | undefined, kind: TemplateKind): string {
  return data?.templates.find((template) => template.kind === kind)?.body ?? '';
}

/** The visit point, or the first point: repairs are done there (Sovkhoznaya 18). */
export function requestValues(request: RequestView, points: PointView[]): Values {
  const point = points.find((p) => p.id === request.visitPointId) ?? points[0];
  const services = request.items.map((item) => item.serviceName).join(', ');
  return {
    name: request.name,
    model: request.modelName,
    problem: services || request.comment,
    price:
      request.items.length > 0 && request.totalRub > 0
        ? formatPrice(request.totalRub, request.totalFrom)
        : null,
    address: point?.address,
  };
}

export function orderValues(order: OrderView): Values {
  const total = order.totalRub > 0 ? formatPrice(order.totalRub, order.totalFrom) : null;
  return {
    name: order.customer.name,
    model: order.deviceName,
    problem: order.problem,
    price: total,
    total,
    number: order.number,
    address: order.point.address,
  };
}

/** The template an order offers first, by its status (specs/client-contact). */
export function orderTemplate(status: OrderView['status']): TemplateKind {
  if (status === 'AWAITING_APPROVAL') return 'ORDER_APPROVAL';
  if (status === 'AWAITING_PART') return 'ORDER_PART';
  return 'ORDER_READY';
}

export const ORDER_TEMPLATES: TemplateKind[] = ['ORDER_READY', 'ORDER_APPROVAL', 'ORDER_PART'];
