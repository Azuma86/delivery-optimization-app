"use client";

import dynamic from "next/dynamic";
import { ChangeEvent, startTransition, useEffect, useMemo, useRef, useState } from "react";

import { solveProblem, validateRemotely } from "../../lib/api";
import { parseCustomersCsv } from "../../lib/csv";
import { createEmptyProblem, createSampleProblem } from "../../lib/sampleProblem";
import { loadProblemFromStorage, saveProblemToStorage } from "../../lib/storage";
import { validateProblem } from "../../lib/validation";
import {
  Customer,
  Depot,
  ProblemDefinition,
  SolveResponse,
  ValidationResult,
  Vehicle
} from "../../types/planning";

const PlanningMap = dynamic(() => import("../map/PlanningMap"), {
  ssr: false,
  loading: () => <div className="map-loading">地図を読み込んでいます...</div>
});

type Selection = { type: "depot" } | { type: "customer"; id: string } | null;

type VehicleBatchForm = {
  count: number;
  capacity: number;
  prefix: string;
};

const routeColors = ["#0f5b78", "#d97342", "#3d7a5f", "#9d5f2e", "#6b7280", "#0b84a5"];

function formatNumber(value: number, fractionDigits = 1) {
  return new Intl.NumberFormat("ja-JP", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits
  }).format(value);
}

function formatDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);

  if (hours === 0) {
    return `${minutes}分`;
  }

  if (minutes === 0) {
    return `${hours}時間`;
  }

  return `${hours}時間${minutes}分`;
}

function makeCustomerId(existingCount: number) {
  return `customer-${Date.now()}-${existingCount + 1}`;
}

function makeVehicleId(existingCount: number) {
  return `vehicle-${Date.now()}-${existingCount + 1}`;
}

function cloneProblem(problem: ProblemDefinition): ProblemDefinition {
  return JSON.parse(JSON.stringify(problem)) as ProblemDefinition;
}

export function PlannerApp() {
  const [problem, setProblem] = useState<ProblemDefinition>(() => createEmptyProblem());
  const [selection, setSelection] = useState<Selection>(null);
  const [clickMode, setClickMode] = useState<"depot" | "customer">("customer");
  const [result, setResult] = useState<SolveResponse | null>(null);
  const [validation, setValidation] = useState<ValidationResult>({ valid: true, errors: [] });
  const [isLoading, setIsLoading] = useState(false);
  const [vehicleBatch, setVehicleBatch] = useState<VehicleBatchForm>({
    count: 1,
    capacity: 10,
    prefix: "車両"
  });
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const storedProblem = loadProblemFromStorage();
    if (storedProblem) {
      setProblem(storedProblem);
    }
  }, []);

  useEffect(() => {
    saveProblemToStorage(problem);
  }, [problem]);

  const selectedCustomer = useMemo(
    () =>
      selection?.type === "customer"
        ? problem.customers.find((customer) => customer.id === selection.id) ?? null
        : null,
    [problem.customers, selection]
  );

  const totalDemand = problem.customers.reduce((sum, customer) => sum + Math.max(customer.demand, 0), 0);
  const totalCapacity = problem.vehicles.reduce((sum, vehicle) => sum + Math.max(vehicle.capacity, 0), 0);

  function updateProblem(updater: (current: ProblemDefinition) => ProblemDefinition) {
    startTransition(() => {
      setProblem((current) => updater(cloneProblem(current)));
    });
  }

  function addCustomerAt(lat: number, lng: number) {
    const customerId = makeCustomerId(problem.customers.length);
    updateProblem((current) => {
      const nextCustomer: Customer = {
        id: customerId,
        name: `配送先${current.customers.length + 1}`,
        lat,
        lng,
        demand: 1,
        note: ""
      };
      current.customers.push(nextCustomer);
      return current;
    });
    setSelection({ type: "customer", id: customerId });
  }

  function setDepotAt(lat: number, lng: number) {
    updateProblem((current) => {
      current.depot = {
        id: current.depot?.id ?? "depot-1",
        name: current.depot?.name || "拠点",
        lat,
        lng
      };
      return current;
    });
    setSelection({ type: "depot" });
  }

  function handleMapClick(lat: number, lng: number) {
    if (clickMode === "depot") {
      setDepotAt(lat, lng);
      return;
    }

    addCustomerAt(lat, lng);
  }

  function updateDepot(patch: Partial<Depot>) {
    updateProblem((current) => {
      if (!current.depot) {
        current.depot = { id: "depot-1", name: "拠点", lat: 43.7384, lng: 7.4246 };
      }
      current.depot = { ...current.depot, ...patch };
      return current;
    });
  }

  function updateCustomer(customerId: string, patch: Partial<Customer>) {
    updateProblem((current) => {
      current.customers = current.customers.map((customer) =>
        customer.id === customerId ? { ...customer, ...patch } : customer
      );
      return current;
    });
  }

  function deleteCustomer(customerId: string) {
    updateProblem((current) => {
      current.customers = current.customers.filter((customer) => customer.id !== customerId);
      return current;
    });
    if (selection?.type === "customer" && selection.id === customerId) {
      setSelection(null);
    }
  }

  function updateVehicle(vehicleId: string, patch: Partial<Vehicle>) {
    updateProblem((current) => {
      current.vehicles = current.vehicles.map((vehicle) =>
        vehicle.id === vehicleId ? { ...vehicle, ...patch } : vehicle
      );
      return current;
    });
  }

  function deleteVehicle(vehicleId: string) {
    updateProblem((current) => {
      current.vehicles = current.vehicles.filter((vehicle) => vehicle.id !== vehicleId);
      return current;
    });
  }

  function addVehiclesBatch() {
    updateProblem((current) => {
      const startIndex = current.vehicles.length;
      for (let index = 0; index < vehicleBatch.count; index += 1) {
        current.vehicles.push({
          id: makeVehicleId(startIndex + index),
          name: `${vehicleBatch.prefix}${startIndex + index + 1}`,
          capacity: vehicleBatch.capacity
        });
      }
      return current;
    });
  }

  async function handleSolve() {
    const localErrors = validateProblem(problem);
    if (localErrors.length > 0) {
      setValidation({ valid: false, errors: localErrors });
      setResult(null);
      return;
    }

    setIsLoading(true);
    try {
      const remoteValidation = await validateRemotely(problem);
      setValidation(remoteValidation);
      if (!remoteValidation.valid) {
        setResult(null);
        return;
      }

      const solveResponse = await solveProblem(problem);
      setResult(solveResponse);
    } catch {
      setValidation({
        valid: false,
        errors: ["配送計画の作成に失敗しました。バックエンドが起動しているか確認してください。"]
      });
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  }

  function handleLoadSample() {
    setProblem(createSampleProblem());
    setSelection(null);
    setResult(null);
    setValidation({ valid: true, errors: [] });
  }

  function handleReset() {
    setProblem(createEmptyProblem());
    setSelection(null);
    setResult(null);
    setValidation({ valid: true, errors: [] });
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(problem, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "delivery-plan.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const importedProblem = JSON.parse(text) as ProblemDefinition;
      setProblem(importedProblem);
      setResult(null);
      setValidation({ valid: true, errors: [] });
    } catch {
      setValidation({ valid: false, errors: ["JSON の読み込みに失敗しました。ファイル内容を確認してください。"] });
    } finally {
      event.target.value = "";
    }
  }

  async function handleImportCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const customers = parseCustomersCsv(await file.text());
      updateProblem((current) => {
        current.customers.push(...customers);
        return current;
      });
      setValidation({ valid: true, errors: [] });
    } catch (error) {
      setValidation({
        valid: false,
        errors: [error instanceof Error ? error.message : "CSV の読み込みに失敗しました。"]
      });
    } finally {
      event.target.value = "";
    }
  }

  return (
    <main className="planner-shell">
      <div className="planner-grid">
        <aside className="sidebar">
          <section className="section-card">
            <span className="eyebrow">Delivery Planning</span>
            <h1 className="page-title">配送計画作成</h1>
            <p className="panel-lead">
              左側で拠点・配送先・車両を設定し、右側の地図で位置とルートを確認できます。
            </p>
          </section>

          <section className="section-card">
            <div className="section-header">
              <h2 className="section-title">地図操作</h2>
              <span className="badge">現在: {clickMode === "depot" ? "拠点を配置" : "配送先を追加"}</span>
            </div>
            <div className="toolbar-group">
              <button
                type="button"
                className={`mode-button ${clickMode === "depot" ? "is-active" : ""}`}
                onClick={() => setClickMode("depot")}
              >
                拠点を地図に置く
              </button>
              <button
                type="button"
                className={`mode-button ${clickMode === "customer" ? "is-active" : ""}`}
                onClick={() => setClickMode("customer")}
              >
                配送先を追加
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => addCustomerAt(problem.depot?.lat ?? 43.7384, (problem.depot?.lng ?? 7.4246) + 0.01)}
              >
                配送先を1件追加
              </button>
            </div>
            <p className="helper-text">
              地図をクリックすると、選択中の対象を追加します。道路距離・所要時間は OSRM から取得します。
            </p>
          </section>

          <section className="section-card">
            <div className="section-header">
              <h2 className="section-title">デポ設定</h2>
              {problem.depot ? <span className="badge">設定済み</span> : <span className="badge">未設定</span>}
            </div>
            {problem.depot ? (
              <div className="field-grid">
                <div className="field-group">
                  <label htmlFor="depot-name">名前</label>
                  <input
                    id="depot-name"
                    value={problem.depot.name}
                    onChange={(event) => updateDepot({ name: event.target.value })}
                  />
                </div>
                <div className="field-grid two-columns">
                  <div className="field-group">
                    <label htmlFor="depot-lat">緯度</label>
                    <input
                      id="depot-lat"
                      type="number"
                      step="0.000001"
                      value={problem.depot.lat}
                      onChange={(event) => updateDepot({ lat: Number(event.target.value) })}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="depot-lng">経度</label>
                    <input
                      id="depot-lng"
                      type="number"
                      step="0.000001"
                      value={problem.depot.lng}
                      onChange={(event) => updateDepot({ lng: Number(event.target.value) })}
                    />
                  </div>
                </div>
                <div className="row-actions">
                  <button type="button" className="ghost-button" onClick={() => setSelection({ type: "depot" })}>
                    地図上で選択
                  </button>
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => {
                      updateProblem((current) => {
                        current.depot = null;
                        return current;
                      });
                      setSelection(null);
                    }}
                  >
                    デポを削除
                  </button>
                </div>
              </div>
            ) : (
              <p className="empty-state">「拠点を地図に置く」を選んで、地図上をクリックしてください。</p>
            )}
          </section>

          <section className="section-card">
            <div className="section-header">
              <h2 className="section-title">配送先一覧</h2>
              <span className="badge">{problem.customers.length}件</span>
            </div>
            <div className="entity-list">
              {problem.customers.length === 0 ? (
                <p className="empty-state">配送先はまだありません。地図クリックか CSV 取込で追加できます。</p>
              ) : (
                problem.customers.map((customer, index) => (
                  <article
                    key={customer.id}
                    className={`entity-item ${
                      selection?.type === "customer" && selection.id === customer.id ? "is-selected" : ""
                    }`}
                  >
                    <div className="entity-header">
                      <div>
                        <h3 className="entity-name">
                          {index + 1}. {customer.name}
                        </h3>
                        <div className="helper-text">
                          需要量 {customer.demand} / {customer.lat.toFixed(4)}, {customer.lng.toFixed(4)}
                        </div>
                      </div>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => setSelection({ type: "customer", id: customer.id })}
                        >
                          編集
                        </button>
                        <button type="button" className="danger-button" onClick={() => deleteCustomer(customer.id)}>
                          削除
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
            {selectedCustomer ? (
              <div className="field-grid" style={{ marginTop: "14px" }}>
                <div className="field-group">
                  <label htmlFor="customer-name">選択中の配送先名</label>
                  <input
                    id="customer-name"
                    value={selectedCustomer.name}
                    onChange={(event) => updateCustomer(selectedCustomer.id, { name: event.target.value })}
                  />
                </div>
                <div className="field-grid two-columns">
                  <div className="field-group">
                    <label htmlFor="customer-lat">緯度</label>
                    <input
                      id="customer-lat"
                      type="number"
                      step="0.000001"
                      value={selectedCustomer.lat}
                      onChange={(event) => updateCustomer(selectedCustomer.id, { lat: Number(event.target.value) })}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="customer-lng">経度</label>
                    <input
                      id="customer-lng"
                      type="number"
                      step="0.000001"
                      value={selectedCustomer.lng}
                      onChange={(event) => updateCustomer(selectedCustomer.id, { lng: Number(event.target.value) })}
                    />
                  </div>
                </div>
                <div className="field-grid two-columns">
                  <div className="field-group">
                    <label htmlFor="customer-demand">需要量</label>
                    <input
                      id="customer-demand"
                      type="number"
                      min="1"
                      value={selectedCustomer.demand}
                      onChange={(event) =>
                        updateCustomer(selectedCustomer.id, { demand: Number(event.target.value) })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="customer-id">ID</label>
                    <input
                      id="customer-id"
                      value={selectedCustomer.id}
                      onChange={(event) => {
                        updateCustomer(selectedCustomer.id, { id: event.target.value });
                        setSelection({ type: "customer", id: event.target.value });
                      }}
                    />
                  </div>
                </div>
                <div className="field-group">
                  <label htmlFor="customer-note">備考</label>
                  <textarea
                    id="customer-note"
                    value={selectedCustomer.note ?? ""}
                    onChange={(event) => updateCustomer(selectedCustomer.id, { note: event.target.value })}
                  />
                </div>
              </div>
            ) : null}
          </section>

          <section className="section-card">
            <div className="section-header">
              <h2 className="section-title">車両設定</h2>
              <span className="badge">{problem.vehicles.length}台</span>
            </div>
            <div className="field-grid">
              <div className="vehicle-batch">
                <div className="field-group">
                  <label htmlFor="vehicle-prefix">名前の接頭辞</label>
                  <input
                    id="vehicle-prefix"
                    value={vehicleBatch.prefix}
                    onChange={(event) =>
                      setVehicleBatch((current) => ({ ...current, prefix: event.target.value || "車両" }))
                    }
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="vehicle-count">追加台数</label>
                  <input
                    id="vehicle-count"
                    type="number"
                    min="1"
                    value={vehicleBatch.count}
                    onChange={(event) =>
                      setVehicleBatch((current) => ({
                        ...current,
                        count: Math.max(1, Number(event.target.value) || 1)
                      }))
                    }
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="vehicle-capacity">積載量</label>
                  <input
                    id="vehicle-capacity"
                    type="number"
                    min="1"
                    value={vehicleBatch.capacity}
                    onChange={(event) =>
                      setVehicleBatch((current) => ({
                        ...current,
                        capacity: Math.max(1, Number(event.target.value) || 1)
                      }))
                    }
                  />
                </div>
              </div>
              <button type="button" className="secondary-button" onClick={addVehiclesBatch}>
                同じ設定で車両を追加
              </button>
            </div>

            <div className="entity-list" style={{ marginTop: "14px" }}>
              {problem.vehicles.map((vehicle) => (
                <article key={vehicle.id} className="entity-item">
                  <div className="field-grid">
                    <div className="field-group">
                      <label>名前</label>
                      <input
                        value={vehicle.name}
                        onChange={(event) => updateVehicle(vehicle.id, { name: event.target.value })}
                      />
                    </div>
                    <div className="field-grid two-columns">
                      <div className="field-group">
                        <label>車両 ID</label>
                        <input
                          value={vehicle.id}
                          onChange={(event) => updateVehicle(vehicle.id, { id: event.target.value })}
                        />
                      </div>
                      <div className="field-group">
                        <label>積載量</label>
                        <input
                          type="number"
                          min="1"
                          value={vehicle.capacity}
                          onChange={(event) => updateVehicle(vehicle.id, { capacity: Number(event.target.value) })}
                        />
                      </div>
                    </div>
                    <div className="row-actions">
                      <button type="button" className="danger-button" onClick={() => deleteVehicle(vehicle.id)}>
                        削除
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="section-card">
            <div className="section-header">
              <h2 className="section-title">実行と保存</h2>
              <span className="badge">
                総需要 {totalDemand} / 総積載量 {totalCapacity}
              </span>
            </div>
            <div className="field-grid">
              <div className="field-grid two-columns">
                <div className="field-group">
                  <label htmlFor="optimization-target">最適化基準</label>
                  <select
                    id="optimization-target"
                    value={problem.options.optimization_target}
                    onChange={(event) =>
                      updateProblem((current) => {
                        current.options.optimization_target = event.target.value as ProblemDefinition["options"]["optimization_target"];
                        return current;
                      })
                    }
                  >
                    <option value="duration">総所要時間を最小化</option>
                    <option value="distance">総距離を最小化</option>
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="time-limit">計算時間（秒）</label>
                  <input
                    id="time-limit"
                    type="number"
                    min="1"
                    value={problem.options.time_limit_seconds}
                    onChange={(event) =>
                      updateProblem((current) => {
                        current.options.time_limit_seconds = Math.max(1, Number(event.target.value) || 1);
                        return current;
                      })
                    }
                  />
                </div>
              </div>
              <div className="helper-text">
                行列プロバイダー: OSRM / プロファイル: {problem.options.osrm_profile}
              </div>
              <div className="action-row">
                <button type="button" className="primary-button" disabled={isLoading} onClick={handleSolve}>
                  {isLoading ? "配送計画を作成中..." : "配送計画を作成"}
                </button>
                <button type="button" className="secondary-button" onClick={handleLoadSample}>
                  サンプルを読み込む
                </button>
                <button type="button" className="ghost-button" onClick={handleReset}>
                  画面を初期化
                </button>
              </div>
              <div className="file-actions">
                <button type="button" className="secondary-button" onClick={handleExportJson}>
                  設定を JSON 保存
                </button>
                <button type="button" className="secondary-button" onClick={() => jsonFileInputRef.current?.click()}>
                  JSON を読み込む
                </button>
                <button type="button" className="secondary-button" onClick={() => csvFileInputRef.current?.click()}>
                  配送先 CSV 取込
                </button>
                <span className="field-hint">入力内容はブラウザにも自動保存されます。</span>
              </div>
              <input
                ref={jsonFileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden-input"
                onChange={handleImportJson}
              />
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden-input"
                onChange={handleImportCsv}
              />
            </div>
          </section>

          {!validation.valid ? (
            <section className="section-card">
              <h2 className="section-title">確認してください</h2>
              <ul className="status-list">
                {validation.errors.map((error) => (
                  <li key={error} className="status-item error">
                    {error}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>

        <section className="content-stack">
          <div className="content-panel map-card">
            <div className="map-toolbar">
              <div>
                <span className="eyebrow">Map</span>
                <h2 className="results-title">地図とルート</h2>
              </div>
              <div className="toolbar-group">
                <span className="badge">拠点 {problem.depot ? "1件" : "0件"}</span>
                <span className="badge">配送先 {problem.customers.length}件</span>
              </div>
            </div>
            <PlanningMap
              depot={problem.depot}
              customers={problem.customers}
              routes={result?.routes ?? []}
              selection={selection}
              onMapClick={handleMapClick}
              onSelectDepot={() => setSelection({ type: "depot" })}
              onSelectCustomer={(customerId) => setSelection({ type: "customer", id: customerId })}
              onDepotDrag={(lat, lng) => updateDepot({ lat, lng })}
              onCustomerDrag={(customerId, lat, lng) => updateCustomer(customerId, { lat, lng })}
            />
          </div>

          <div className="content-panel results-panel">
            <div className="section-header">
              <div>
                <span className="eyebrow">Result</span>
                <h2 className="results-title">結果表示</h2>
              </div>
              {result ? <span className="badge">処理時間 {result.elapsed_ms} ms</span> : null}
            </div>

            {result ? (
              <>
                <div className="metric-grid" style={{ marginTop: "14px" }}>
                  <article className="metric-card">
                    <div className="metric-label">総走行距離</div>
                    <div className="metric-value">{formatNumber(result.summary.total_distance, 1)} km</div>
                  </article>
                  <article className="metric-card">
                    <div className="metric-label">総所要時間</div>
                    <div className="metric-value">{formatDuration(result.summary.total_duration_seconds)}</div>
                  </article>
                  <article className="metric-card">
                    <div className="metric-label">使用車両数</div>
                    <div className="metric-value">{result.summary.used_vehicles} 台</div>
                  </article>
                  <article className="metric-card">
                    <div className="metric-label">平均積載率</div>
                    <div className="metric-value">
                      {result.routes.length === 0
                        ? "0%"
                        : `${formatNumber(
                            result.routes.reduce((sum, route) => sum + route.utilization_rate, 0) / result.routes.length,
                            1
                          )}%`}
                    </div>
                  </article>
                  <article className="metric-card">
                    <div className="metric-label">配送件数</div>
                    <div className="metric-value">{result.summary.total_deliveries} 件</div>
                  </article>
                  <article className="metric-card">
                    <div className="metric-label">総積載量</div>
                    <div className="metric-value">{result.summary.total_load}</div>
                  </article>
                </div>

                {result.violations.length > 0 ? (
                  <ul className="status-list" style={{ marginTop: "16px" }}>
                    {result.violations.map((message) => (
                      <li
                        key={message}
                        className={`status-item ${result.status === "error" ? "error" : "warning"}`}
                      >
                        {message}
                      </li>
                    ))}
                  </ul>
                ) : null}

                {result.unassigned_customers.length > 0 ? (
                  <section style={{ marginTop: "18px" }}>
                    <h3 className="section-title">未割当配送先</h3>
                    <div className="entity-list" style={{ marginTop: "10px" }}>
                      {result.unassigned_customers.map((customer) => (
                        <article key={customer.id} className="entity-item">
                          <h4 className="entity-name">{customer.name}</h4>
                          <div className="helper-text">
                            需要量 {customer.demand} / {customer.lat.toFixed(4)}, {customer.lng.toFixed(4)}
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                ) : null}

                <section style={{ marginTop: "18px" }}>
                  <h3 className="section-title">車両ごとのルート</h3>
                  <div className="entity-list" style={{ marginTop: "10px" }}>
                    {result.routes.length === 0 ? (
                      <p className="empty-state">割り当てられたルートはありません。</p>
                    ) : (
                      result.routes.map((route, index) => (
                        <details key={route.vehicle_id} className="route-card" open={index === 0}>
                          <summary className="route-summary">
                            <div className="route-title">
                              <span
                                className="route-color"
                                style={{ backgroundColor: routeColors[index % routeColors.length] }}
                              />
                              {route.vehicle_name}
                            </div>
                            <div className="route-metrics">
                              <span>距離 {formatNumber(route.distance, 1)} km</span>
                              <span>所要時間 {formatDuration(route.duration_seconds)}</span>
                              <span>
                                積載 {route.load} / {route.capacity}
                              </span>
                              <span>積載率 {formatNumber(route.utilization_rate, 1)}%</span>
                              <span>訪問 {Math.max(route.stops.length - 2, 0)}件</span>
                            </div>
                          </summary>
                          <ol className="stop-list">
                            {route.stops.map((stop, stopIndex) => (
                              <li key={`${route.vehicle_id}-${stop.id}-${stopIndex}`} className="stop-item">
                                <strong>
                                  {stopIndex + 1}. {stop.name}
                                </strong>
                                <span className="stop-meta">
                                  {stop.type === "depot" ? "拠点" : `配送先 / 需要量 ${stop.demand ?? 0}`}
                                </span>
                                <span className="stop-meta">
                                  {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}
                                </span>
                              </li>
                            ))}
                          </ol>
                        </details>
                      ))
                    )}
                  </div>
                </section>
              </>
            ) : (
              <p className="empty-state">
                「配送計画を作成」を押すと、総距離、車両ごとの順番、積載状況をここに表示します。
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
