<?php

// 01.07 история переходов заявки: статусы, этапы, действие, ответственный пользователь и дата

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('application_transitions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->foreignId('from_stage_id')->nullable()->constrained('selection_stages')->nullOnDelete();
            $table->foreignId('to_stage_id')->nullable()->constrained('selection_stages')->nullOnDelete();
            $table->string('from_stage_title')->nullable();
            $table->string('to_stage_title')->nullable();
            $table->string('from_status', 30);
            $table->string('to_status', 30);
            $table->string('action', 30);
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_transitions');
    }
};
