import { AppProviders } from "./AppProviders";
import { AppRouter } from "./AppRouter";
import { SocketBridge } from "./SocketBridge";

export default function App() {
    return (
        <AppProviders>
            <SocketBridge>
                <AppRouter />
            </SocketBridge>
        </AppProviders>
    );
}
