// Registers handler(msg, send, done) as node's 'input' handler, holding any
// message that arrives while node.plate's status is still unknown (4), e.g.
// before the python co-process has started (#43). Held messages are handled
// in arrival order once the status is known, or fail with done(err) if it is
// still unknown after the pi-plates library's timeout.
module.exports = function plate_input (node, handler) {
    const waiting = new Set();

    node.on('input', function (msg, send, done) {
        if (node.plate.plate_status != 4) {
            handler(msg, send, done);
            return;
        }

        node.status({fill: "yellow", shape: "ring", text: "waiting for plate"});
        const cancel = node.plate.when_ready((err) => {
            waiting.delete(cancel);
            if (err) {
                node.status({fill: "red", shape: "ring", text: "plate not ready"});
                done(err);
                return;
            }
            handler(msg, send, done);
        });
        waiting.add(cancel);
    });

    // drop held messages when the node is stopped or redeployed
    node.on('close', function () {
        for (const cancel of waiting)
            cancel();
        waiting.clear();
    });
};
