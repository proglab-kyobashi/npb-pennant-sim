import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** この値が変わるとエラー状態をリセットして再描画する */
  resetKey?: string;
  title?: string;
  onRecover?: () => void;
};

type State = {
  error: Error | null;
  componentStack: string;
};

export class ErrorBoundary extends Component<Props, State> {
  // @types/react 未導入のため Component のメンバー型を明示する
  declare props: Readonly<Props>;
  declare setState: (state: Partial<State>) => void;
  state: State = { error: null, componentStack: "" };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
    this.setState({ componentStack: info.componentStack ?? "" });
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null, componentStack: "" });
    }
  }

  private handleRecover = () => {
    this.setState({ error: null, componentStack: "" });
    this.props.onRecover?.();
  };

  render() {
    const { error, componentStack } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="flex-1 min-h-0 overflow-auto bg-red-950/40 border-2 border-red-600 rounded p-4 text-white font-mono flex flex-col gap-3">
        <div className="text-base font-black text-red-300">⚠ {this.props.title ?? "画面の表示中にエラーが発生しました"}</div>
        <div className="text-xs text-red-100">
          データは保存されたままです。下のボタンで戻るか、ページを再読み込みしてください。
          続く場合は、下のエラー内容を教えてください。
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={this.handleRecover}
            className="px-3 py-2 text-xs font-bold rounded bg-lime-600 hover:bg-lime-500 text-black"
          >
            戻る
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-3 py-2 text-xs font-bold rounded bg-gray-700 hover:bg-gray-600 border border-gray-500"
          >
            ページを再読み込み
          </button>
        </div>
        <pre className="text-[10px] leading-snug whitespace-pre-wrap break-all bg-black/60 border border-red-900 rounded p-2 text-red-200 max-h-64 overflow-auto">
          {String(error?.stack || error?.message || error)}
          {componentStack}
        </pre>
      </div>
    );
  }
}
