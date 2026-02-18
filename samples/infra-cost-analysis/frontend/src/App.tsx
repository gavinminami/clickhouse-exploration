import Dashboard from './components/Dashboard';

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Infrastructure Cost Analysis</h1>
        <p>AWS CUR2 Cost Explorer powered by ClickHouse</p>
      </header>
      <main>
        <Dashboard />
      </main>
    </div>
  );
}
