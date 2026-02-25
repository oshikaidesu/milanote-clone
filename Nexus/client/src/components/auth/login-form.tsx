import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import gradientImage1 from '@/assets/images/gradient/gradient-1.jpg';
import { ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { toast } from "sonner";

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [simpleUsername, setSimpleUsername] = useState('');
  const [error, setError] = useState('');
  const [simpleError, setSimpleError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSimpleLoading, setIsSimpleLoading] = useState(false);

  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.msg || 'Failed to login');
      toast.success('ログインしました');
      login(data.token, data.user);
      navigate('/');
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'An unknown error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSimpleLogin = async () => {
    if (!simpleUsername.trim()) return;
    setSimpleError('');
    setIsSimpleLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/auth/login-simple`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: simpleUsername }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.msg || 'ログインに失敗しました');
      toast.success('ログインしました');
      login(data.token, data.user);
      navigate('/');
    } catch (error: unknown) {
      setSimpleError(error instanceof Error ? error.message : 'ログインに失敗しました');
    } finally {
      setIsSimpleLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid p-0 md:grid-cols-2">
          <Button
            variant="ghost"
            onClick={() => navigate('/')}
            className="absolute top-4 left-4 w-fit"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <form className="p-6 md:p-8" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-6">
              <div className="flex flex-col items-center text-center">
                <h1 className="text-2xl font-bold">Welcome back</h1>
                <p className="text-muted-foreground text-balance">
                  Login to your Nexus account
                </p>
              </div>

              {/* ユーザー名のみログイン */}
              <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4">
                <p className="text-sm font-medium text-center">ユーザー名でログイン</p>
                <Input
                  type="text"
                  placeholder="ユーザー名を入力"
                  value={simpleUsername}
                  onChange={(e) => setSimpleUsername(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSimpleLogin()}
                />
                {simpleError && <p className="text-sm font-medium text-red-500">{simpleError}</p>}
                <Button
                  type="button"
                  className="w-full"
                  disabled={isSimpleLoading || !simpleUsername.trim()}
                  onClick={handleSimpleLogin}
                >
                  {isSimpleLoading ? 'ログイン中...' : 'ログイン'}
                </Button>
              </div>

              <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                <span className="relative z-10 bg-card px-2 text-muted-foreground">または</span>
              </div>

              <div className="grid gap-3">
                <Label htmlFor="username">ユーザー名（ID）</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="username"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="grid gap-3">
                <div className="flex items-center">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    to="/forgot-password"
                    className="ml-auto text-sm underline-offset-2 hover:underline"
                  >
                    Forgot your password?
                  </Link>
                </div>
                <Input 
                  id="password" 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error && <p className="text-sm font-medium text-red-500">{error}</p>}
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'ログイン中...' : 'パスワードでログイン'}
              </Button>
              <div className="text-center text-sm">
                Don&apos;t have an account?{" "}
                <Link to="/register" className="underline underline-offset-4">
                  Sign up
                </Link>
              </div>
            </div>
          </form>
          <div className="bg-muted relative hidden md:block">
            <img
               src={gradientImage1}
               alt="Image"
               className="absolute inset-0 h-full w-full "
            />
          </div>
        </CardContent>
      </Card>
      <div className="text-muted-foreground *:[a]:hover:text-primary text-center text-xs text-balance *:[a]:underline *:[a]:underline-offset-4">
        By clicking continue, you agree to our <a href="/terms">Terms of Service</a>{" "}
        and <a href="/privacy">Privacy Policy</a>.
      </div>
    </div>
  );
}