'use client';

import { useState } from 'react';
import { Send, Bot, User, Loader2 } from 'lucide-react';

interface Message {
 id: string;
 content: string;
 sender: 'user' | 'ai';
 timestamp: Date;
}

export default function ChatInterface() {
 const [messages, setMessages] = useState<Message[]>([
   {
     id: '1',
     content: "Hi! I'm your AI Business Analyst. I can analyze your business data, provide strategic insights, and help you make data-driven decisions. What would you like to know about your business?",
     sender: 'ai',
     timestamp: new Date()
   }
 ]);
 const [inputMessage, setInputMessage] = useState('');
 const [isLoading, setIsLoading] = useState(false);

 const sendMessage = async () => {
   if (!inputMessage.trim()) return;

   const userMessage: Message = {
     id: Date.now().toString(),
     content: inputMessage,
     sender: 'user',
     timestamp: new Date()
   };

   setMessages(prev => [...prev, userMessage]);
   setInputMessage('');
   setIsLoading(true);

   try {
     const response = await fetch('http://localhost:3001/analyze', {
       method: 'POST',
       headers: {
         'Content-Type': 'application/json',
       },
       body: JSON.stringify({ query: inputMessage })
     });

     if (!response.ok) {
       throw new Error(`HTTP ${response.status}: ${response.statusText}`);
     }

     const data = await response.json();

     if (data.success) {
       const aiMessage: Message = {
         id: (Date.now() + 1).toString(),
         content: data.response,
         sender: 'ai',
         timestamp: new Date()
       };
       setMessages(prev => [...prev, aiMessage]);
     } else {
       throw new Error(data.error || 'Analysis failed');
     }
   } catch (error) {
     console.error('Chat error:', error);
     const errorMessage: Message = {
       id: (Date.now() + 1).toString(),
       content: `❌ **Connection Error** ${error instanceof Error ? error.message : 'Unknown error'} **Your AI business analyst is ready once the connection is working!**`,
       sender: 'ai',
       timestamp: new Date()
     };
     setMessages(prev => [...prev, errorMessage]);
   } finally {
     setIsLoading(false);
   }
 };

 const handleKeyPress = (e: React.KeyboardEvent) => {
   if (e.key === 'Enter' && !e.shiftKey) {
     e.preventDefault();
     sendMessage();
   }
 };

 return (
   <div className="flex flex-col h-screen bg-gray-50">
     {/* Header */}
     <div className="bg-white shadow-sm border-b p-4">
       <div className="flex items-center gap-3">
         <Bot className="w-8 h-8 text-blue-600" />
         <div>
           <h1 className="text-xl font-bold text-gray-900">Askara AI Business Analyst</h1>
           <p className="text-sm text-gray-600">Real-time business intelligence with $45,390 revenue analysis</p>
         </div>
       </div>
     </div>

     {/* Messages */}
     <div className="flex-1 overflow-y-auto p-4 space-y-4">
       {messages.map((message) => (
         <div
           key={message.id}
           className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
         >
           <div
             className={`max-w-3xl rounded-lg p-4 ${
               message.sender === 'user'
                 ? 'bg-blue-600 text-white'
                 : 'bg-white border shadow-sm'
             }`}
           >
             <div className="flex items-start gap-3">
               {message.sender === 'ai' && (
                 <Bot className="w-6 h-6 text-blue-600 mt-1 flex-shrink-0" />
               )}
               <div className="flex-1">
                 <div className="whitespace-pre-wrap text-sm leading-relaxed">
                   {message.content}
                 </div>
                 <div className={`text-xs mt-2 ${
                   message.sender === 'user' ? 'text-blue-100' : 'text-gray-500'
                 }`}>
                   {message.timestamp.toLocaleTimeString()}
                 </div>
               </div>
               {message.sender === 'user' && (
                 <User className="w-6 h-6 text-white mt-1 flex-shrink-0" />
               )}
             </div>
           </div>
         </div>
       ))}
       
       {isLoading && (
         <div className="flex justify-start">
           <div className="bg-white border shadow-sm rounded-lg p-4">
             <div className="flex items-center gap-3">
               <Bot className="w-6 h-6 text-blue-600" />
               <div className="flex items-center gap-2">
                 <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                 <span className="text-sm text-gray-600">Analyzing your business data...</span>
               </div>
             </div>
           </div>
         </div>
       )}
     </div>

     {/* Input */}
     <div className="bg-white border-t p-4">
       <div className="flex gap-3">
         <textarea
           value={inputMessage}
           onChange={(e) => setInputMessage(e.target.value)}
           onKeyPress={handleKeyPress}
           placeholder="Ask about your business performance, growth opportunities, customer insights..."
           className="flex-1 resize-none border rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
           rows={2}
           disabled={isLoading}
         />
         <button
           onClick={sendMessage}
           disabled={isLoading || !inputMessage.trim()}
           className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
         >
           <Send className="w-4 h-4" />
           Send
         </button>
       </div>
       
       {/* Quick Questions */}
       <div className="mt-3 flex flex-wrap gap-2">
         {[
           "What's our biggest growth opportunity?",
           "How can we increase revenue?",
           "Which customers should we focus on?",
           "What are our key performance metrics?"
         ].map((question) => (
           <button
             key={question}
             onClick={() => setInputMessage(question)}
             className="text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded-full text-gray-700 transition-colors"
             disabled={isLoading}
           >
             {question}
           </button>
         ))}
       </div>
     </div>
   </div>
 );
}
