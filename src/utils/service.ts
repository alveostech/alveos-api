import serviceConfigs from "$config/services"

type ServiceConfigs = typeof serviceConfigs
type ServiceSlug = keyof ServiceConfigs
type ServiceInstance<K extends ServiceSlug> = ServiceConfigs[K]

function service<K extends ServiceSlug>(slug: K): ServiceInstance<K> {
  return serviceConfigs[slug]
}

export { service, serviceConfigs }
export type { ServiceInstance, ServiceSlug }
export default service
