import { useEffect, useState } from 'react'
import TaskForm from '@/components/TaskForm'
import TaskList from '@/components/TaskList'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import API from '@/services/api'

const initialForm = { title: '', description: '', status: 'pending', priority: 'medium' }

const Task = () => {
  const [tasks, setTasks] = useState([])
  const [formData, setFormData] = useState(initialForm)
  const [editing, setEditing] = useState(false)
  const [editId, setEditId] = useState(null)

  const fetchTasks = async () => { try { const response = await API.get('/tasks/all'); setTasks(response.data.data || []) } catch (error) { console.error('Error fetching tasks', error) } }
  useEffect(() => { fetchTasks() }, [])
  const resetForm = () => { setFormData(initialForm); setEditId(null); setEditing(false) }
  const handleSubmit = async (event) => { event.preventDefault(); try { if (editing) await API.put(`/tasks/${editId}`, formData); else await API.post('/tasks/create', formData); await fetchTasks(); resetForm() } catch (error) { console.error('Error saving task', error) } }
  const handleEdit = (task) => { setFormData({ title: task.title, description: task.description || '', status: task.status, priority: task.priority }); setEditId(task._id); setEditing(true) }
  const handleDelete = async (id) => { try { await API.delete(`/tasks/${id}`); await fetchTasks() } catch (error) { console.error('Error deleting task', error) } }

  return <div className="min-h-screen bg-gray-100 p-6"><h1 className="text-3xl font-bold">Task Management</h1><p className="mt-2 text-gray-600">Manage daily tasks</p><Card className="mx-auto mt-6 max-w-xl"><CardHeader><CardTitle>{editing ? 'Edit Task' : 'Create Task'}</CardTitle></CardHeader><CardContent><TaskForm formData={formData} setFormData={setFormData} onSubmit={handleSubmit} editing={editing} />{editing && <Button type="button" variant="outline" className="mt-2 w-full" onClick={resetForm}>Cancel Editing</Button>}</CardContent></Card><div className="mx-auto mt-8 max-w-xl"><h2 className="text-xl font-bold">All Tasks: {tasks.length}</h2><TaskList tasks={tasks} onEdit={handleEdit} onDelete={handleDelete} /></div></div>
}

export default Task
