// Keep the same navigation layout for the whole visit, including when
// network conditions change while a visitor is using the gallery.
export const saveData = navigator.connection?.saveData === true
