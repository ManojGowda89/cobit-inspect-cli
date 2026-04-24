"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pushEvent = pushEvent;
exports.allEvents = allEvents;
exports.clearEvents = clearEvents;
const MAX_EVENTS = 5000;
const events = [];
function pushEvent(event) {
    events.push({
        timestamp: Date.now(),
        ...event
    });
    if (events.length > MAX_EVENTS) {
        events.splice(0, events.length - MAX_EVENTS);
    }
}
function allEvents() {
    return events;
}
function clearEvents() {
    events.length = 0;
}
//# sourceMappingURL=store.js.map