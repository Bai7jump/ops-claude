import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Terminal, Send, X } from 'lucide-react';
import { sessionApi } from '../services/api';

const TerminalPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [command, setCommand] = useState('');
  const [output, setOutput] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 自动滚动到底部
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  useEffect(() => {
    // 初始欢迎信息
    setOutput([
      'Welcome to ops-claude SSH terminal',
      'Type commands to execute on the server',
      '----------------------------------------',
      ''
    ]);
  }, []);

  const handleExecuteCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim() || !sessionId) return;

    const cmd = command.trim();
    setCommand('');
    setOutput(prev => [...prev, `$ ${cmd}`]);
    setIsLoading(true);

    try {
      const response: any = await sessionApi.executeCommand(sessionId, cmd);
      if (response.success && response.data) {
        const { stdout, stderr } = response.data;
        if (stdout) {
          setOutput(prev => [...prev, stdout]);
        }
        if (stderr) {
          setOutput(prev => [...prev, `stderr: ${stderr}`]);
        }
      }
    } catch (error) {
      console.error('[Terminal] Failed to execute command:', error);
      setOutput(prev => [...prev, `Error: Failed to execute command`]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleExecuteCommand(e);
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-900 text-gray-100">
      {/* 顶部栏 */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/servers')}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center space-x-2">
            <Terminal className="w-5 h-5 text-green-400" />
            <span className="font-semibold">SSH Terminal</span>
            {sessionId && (
              <span className="text-sm text-gray-400">
                Session: {sessionId.slice(0, 12)}...
              </span>
            )}
          </div>
        </div>
        <button
          onClick={() => navigate('/servers')}
          className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* 终端输出区域 */}
      <div
        ref={outputRef}
        className="flex-1 overflow-auto p-4 font-mono text-sm"
      >
        {output.map((line, index) => (
          <div key={index} className="mb-1">
            {line.startsWith('$') ? (
              <span className="text-green-400">{line}</span>
            ) : line.startsWith('stderr:') ? (
              <span className="text-red-400">{line}</span>
            ) : (
              <span className="text-gray-100">{line}</span>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="text-yellow-400 animate-pulse">_</div>
        )}
      </div>

      {/* 命令输入区域 */}
      <div className="p-4 bg-gray-800 border-t border-gray-700">
        <form onSubmit={handleExecuteCommand} className="flex items-end space-x-3">
          <div className="flex-1">
            <div className="flex items-center space-x-2 mb-2">
              <span className="text-green-400 font-mono">$</span>
            </div>
            <textarea
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a command... (Enter to execute, Shift+Enter for new line)"
              className="w-full bg-gray-900 text-gray-100 border border-gray-600 rounded-lg px-3 py-2 font-mono resize-none focus:outline-none focus:border-green-400"
              rows={1}
              disabled={isLoading}
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !command.trim()}
            className="btn btn-primary flex items-center space-x-2 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>执行</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default TerminalPage;