"use client";

import * as React from "react";
import { Check, Copy, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type PasswordOptions = {
  length: number;
  includeLowercase: boolean;
  includeUppercase: boolean;
  includeNumbers: boolean;
  includeSymbols: boolean;
  avoidAmbiguous: boolean;
};

const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const NUMBERS = "0123456789";
const SYMBOLS = "!@#$%^&*()_+-=[]{}|;:,.<>?/~";

const AMBIGUOUS = new Set(["0", "O", "o", "1", "l", "I", "|"]);

const getCrypto = () => {
  if (typeof window === "undefined") return null;
  return window.crypto ?? null;
};

const pickRandomIndex = (maxExclusive: number) => {
  const cryptoObj = getCrypto();
  if (!cryptoObj || maxExclusive <= 0) return 0;

  const range = 0xffffffff;
  const limit = range - (range % maxExclusive);

  const random32 = new Uint32Array(1);
  // rejection sampling to avoid modulo bias
  while (true) {
    cryptoObj.getRandomValues(random32);
    const value = random32[0] ?? 0;
    if (value < limit) return value % maxExclusive;
  }
};

const shuffleInPlace = (arr: string[]) => {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = pickRandomIndex(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j] as string;
    arr[j] = tmp as string;
  }
};

const filterAmbiguous = (chars: string, avoidAmbiguous: boolean) => {
  if (!avoidAmbiguous) return chars;
  return Array.from(chars)
    .filter((c) => !AMBIGUOUS.has(c))
    .join("");
};

const buildCharSets = (options: PasswordOptions) => {
  const lowercase = filterAmbiguous(LOWERCASE, options.avoidAmbiguous);
  const uppercase = filterAmbiguous(UPPERCASE, options.avoidAmbiguous);
  const numbers = filterAmbiguous(NUMBERS, options.avoidAmbiguous);
  const symbols = filterAmbiguous(SYMBOLS, options.avoidAmbiguous);

  const sets: Array<{ id: string; chars: string; enabled: boolean }> = [
    { id: "lowercase", chars: lowercase, enabled: options.includeLowercase },
    { id: "uppercase", chars: uppercase, enabled: options.includeUppercase },
    { id: "numbers", chars: numbers, enabled: options.includeNumbers },
    { id: "symbols", chars: symbols, enabled: options.includeSymbols },
  ];

  const enabledSets = sets.filter((s) => s.enabled && s.chars.length > 0);
  const pool = enabledSets.map((s) => s.chars).join("");

  return { enabledSets, pool };
};

const generatePassword = (options: PasswordOptions) => {
  const { enabledSets, pool } = buildCharSets(options);
  if (!pool) return { password: "", error: "至少选择一种字符类型。" };
  if (options.length < enabledSets.length) {
    return {
      password: "",
      error: `长度至少为 ${enabledSets.length}，才能保证每种已选字符都出现一次。`,
    };
  }

  const chars: string[] = [];

  for (const set of enabledSets) {
    const idx = pickRandomIndex(set.chars.length);
    chars.push(set.chars[idx] as string);
  }

  for (let i = chars.length; i < options.length; i += 1) {
    const idx = pickRandomIndex(pool.length);
    chars.push(pool[idx] as string);
  }

  shuffleInPlace(chars);
  return { password: chars.join(""), error: "" };
};

const log2 = (x: number) => Math.log(x) / Math.log(2);

const estimateStrength = (options: PasswordOptions) => {
  const { pool } = buildCharSets(options);
  const poolSize = pool.length;
  const entropyBits = poolSize > 0 ? options.length * log2(poolSize) : 0;

  const score =
    entropyBits >= 80
      ? 4
      : entropyBits >= 60
        ? 3
        : entropyBits >= 40
          ? 2
          : entropyBits >= 28
            ? 1
            : 0;

  const label =
    score === 4
      ? "很强"
      : score === 3
        ? "强"
        : score === 2
          ? "一般"
          : score === 1
            ? "弱"
            : "很弱";

  return { poolSize, entropyBits, score, label };
};

export const PasswordGenerator = () => {
  const [options, setOptions] = React.useState<PasswordOptions>({
    length: 16,
    includeLowercase: true,
    includeUppercase: true,
    includeNumbers: true,
    includeSymbols: false,
    avoidAmbiguous: true,
  });

  const [password, setPassword] = React.useState<string>("");
  const [error, setError] = React.useState<string>("");
  const [copied, setCopied] = React.useState<boolean>(false);

  const strength = React.useMemo(
    () => estimateStrength(options),
    [options]
  );

  const handleGenerate = React.useCallback(() => {
    setCopied(false);
    const result = generatePassword(options);
    setError(result.error);
    if (!result.password) return;
    setPassword(result.password);
  }, [options]);

  const handleCopy = React.useCallback(async () => {
    if (!password) return;
    setError("");

    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setError("复制失败：浏览器不允许访问剪贴板。");
    }
  }, [password]);

  React.useEffect(() => {
    handleGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const strengthColor =
    strength.score >= 4
      ? "bg-emerald-500"
      : strength.score === 3
        ? "bg-lime-500"
        : strength.score === 2
          ? "bg-amber-500"
          : strength.score === 1
            ? "bg-orange-500"
            : "bg-red-500";

  return (
    <TooltipProvider>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>密码生成器</CardTitle>
            <CardDescription>
              本地生成，不上传。可选字符集，保证每种已选类型至少出现一次。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="generated-password">生成结果</Label>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  {strength.poolSize > 0 ? (
                    <>
                      强度：<span className="font-medium">{strength.label}</span>
                      <span className="mx-2">·</span>
                      约 {Math.round(strength.entropyBits)} bits
                    </>
                  ) : (
                    <>请选择字符类型</>
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                <Input
                  id="generated-password"
                  aria-label="生成的密码"
                  readOnly
                  value={password}
                  placeholder="点击生成"
                  className="font-mono"
                />

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="secondary"
                      aria-label="复制密码"
                      onClick={handleCopy}
                      disabled={!password}
                    >
                      {copied ? <Check /> : <Copy />}
                      <span className="hidden sm:inline">
                        {copied ? "已复制" : "复制"}
                      </span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {copied ? "已复制到剪贴板" : "复制到剪贴板"}
                  </TooltipContent>
                </Tooltip>

                <Button
                  type="button"
                  aria-label="重新生成密码"
                  onClick={handleGenerate}
                >
                  <RefreshCw />
                  <span className="hidden sm:inline">生成</span>
                </Button>
              </div>

              <div
                className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                aria-label="强度条"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={4}
                aria-valuenow={strength.score}
              >
                <div
                  className={cn(
                    "h-full transition-[width,background-color] duration-300",
                    strengthColor
                  )}
                  style={{ width: `${(strength.score / 4) * 100}%` }}
                />
              </div>

              {error ? (
                <div
                  className="text-sm text-red-600 dark:text-red-500"
                  role="alert"
                >
                  {error}
                </div>
              ) : null}

              {copied ? (
                <div
                  className="text-sm font-medium text-emerald-600 dark:text-emerald-500"
                  role="status"
                  aria-live="polite"
                >
                  已复制到剪贴板
                </div>
              ) : (
                <div className="sr-only" role="status" aria-live="polite">
                  {/* keep a stable live region for screen readers */}
                </div>
              )}
            </div>

            <Separator />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="length-slider">长度</Label>
                <div className="rounded-md border border-zinc-200 px-2 py-1 text-sm font-medium dark:border-zinc-800">
                  {options.length}
                </div>
              </div>
              <Slider
                id="length-slider"
                aria-label="密码长度"
                min={6}
                max={64}
                step={1}
                value={[options.length]}
                onValueChange={(value) => {
                  const nextLength = value[0] ?? 16;
                  setOptions((prev) => ({ ...prev, length: nextLength }));
                }}
              />
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>6</span>
                <span>64</span>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="opt-lowercase"
                  checked={options.includeLowercase}
                  onCheckedChange={(checked) => {
                    setOptions((prev) => ({
                      ...prev,
                      includeLowercase: checked === true,
                    }));
                  }}
                />
                <div className="space-y-1">
                  <Label htmlFor="opt-lowercase">小写字母</Label>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    a-z
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="opt-uppercase"
                  checked={options.includeUppercase}
                  onCheckedChange={(checked) => {
                    setOptions((prev) => ({
                      ...prev,
                      includeUppercase: checked === true,
                    }));
                  }}
                />
                <div className="space-y-1">
                  <Label htmlFor="opt-uppercase">大写字母</Label>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    A-Z
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="opt-numbers"
                  checked={options.includeNumbers}
                  onCheckedChange={(checked) => {
                    setOptions((prev) => ({
                      ...prev,
                      includeNumbers: checked === true,
                    }));
                  }}
                />
                <div className="space-y-1">
                  <Label htmlFor="opt-numbers">数字</Label>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    0-9
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="opt-symbols"
                  checked={options.includeSymbols}
                  onCheckedChange={(checked) => {
                    setOptions((prev) => ({
                      ...prev,
                      includeSymbols: checked === true,
                    }));
                  }}
                />
                <div className="space-y-1">
                  <Label htmlFor="opt-symbols">符号</Label>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    !@#$%^&amp;*…
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1">
                <Label htmlFor="opt-ambiguous">避免易混淆字符</Label>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  过滤 0/O/o、1/I/l、| 等
                </div>
              </div>
              <Checkbox
                id="opt-ambiguous"
                checked={options.avoidAmbiguous}
                onCheckedChange={(checked) => {
                  setOptions((prev) => ({
                    ...prev,
                    avoidAmbiguous: checked === true,
                  }));
                }}
                aria-label="避免易混淆字符"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              提示：优先用密码管理器；不同网站使用不同密码。
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                aria-label="生成一个仅字母数字的密码"
                onClick={() => {
                  const nextOptions: PasswordOptions = {
                    ...options,
                    includeLowercase: true,
                    includeUppercase: true,
                    includeNumbers: true,
                    includeSymbols: false,
                  };
                  setOptions(nextOptions);
                  setCopied(false);
                  const result = generatePassword(nextOptions);
                  setError(result.error);
                  if (!result.password) return;
                  setPassword(result.password);
                }}
              >
                常用组合
              </Button>
              <Button
                type="button"
                className="w-full sm:w-auto"
                aria-label="生成新密码"
                onClick={handleGenerate}
              >
                <RefreshCw />
                生成新密码
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </TooltipProvider>
  );
};

