// Helper function to create event
export function createOrderEvent(eventType, data) {
    return {
        eventType,
        eventId: generateEventId(),
        timestamp: Date.now(),
        version: '1.0.0',
        data,
    };
}
// Helper to generate event ID
function generateEventId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
// Serialization helpers
export function serializeEvent(event) {
    return JSON.stringify(event);
}
export function deserializeEvent(data) {
    return JSON.parse(data);
}
//# sourceMappingURL=order.events.js.map